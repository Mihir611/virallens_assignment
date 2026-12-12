import { Router, type RequestHandler } from "express";
import { randomUUID } from "node:crypto";
import { authenticate } from "../middleware/auth.js";
import { promises as fs } from "node:fs";
import { extractPdf } from "../services/pdf.js";
import { createChunks } from "../services/chunk.js";
import { documentIdParamsSchema, searchBodySchema } from "../schemas/common.js";
import { generateEmbeddings } from "../services/embeddings.js";
import { searchDocument } from "../services/rag.js";
import multer from "multer";
import mongoose, { type HydratedDocument } from "mongoose";
import path from "node:path";
import os from "node:os";
import Documents, { type IDocument } from "../models/Documents.js";
import Chunk from "../models/Chunk.js";

const router: Router = Router();
const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(os.tmpdir(), "virallens-uploads"));
await fs.mkdir(uploadDir, { recursive: true });

//configuring multer
const storage = multer.diskStorage({
    destination: async (_req, _file, cb) => {
        try {
            await fs.mkdir(uploadDir, { recursive: true });
            cb(null, uploadDir);
        } catch (error) {
            cb(error as Error, uploadDir);
        }
    },

    filename: (_req, _file, cb) => {
        cb(null, `${randomUUID()}.pdf`);
    },
});

//Accepting only pdf files
const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        const isPDF = file.mimetype === "application/pdf" && path.extname(file.originalname).toLowerCase() === ".pdf";
        if (!isPDF) return cb(new Error("Only PDF files are allowed"))
        cb(null, true);
    }
});

const uploadSingle: RequestHandler = (req, res, next) => {
    upload.single("file")(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            const tooBig = err.code === "LIMIT_FILE_SIZE";
            return res.status(tooBig ? 413 : 400).json({
                message: tooBig ? "File is too large (max 20 MB)" : "Invalid upload",
            });
        }
        if (err instanceof Error) {
            return res.status(400).json({ message: err.message });
        }
        next();
    });
};

async function hasPdfSignature(filePath: string): Promise<boolean> {
    const handle = await fs.open(filePath, "r");
    try {
        const { buffer, bytesRead } = await handle.read(Buffer.alloc(5), 0, 5, 0);
        return bytesRead === 5 && buffer.toString("latin1") === "%PDF-";
    } finally {
        await handle.close();
    }
}

//Removing older versions of the chunks
async function removeOlderVersions(doc: HydratedDocument<IDocument>) {
    const older = await Documents.find({
        userId: doc.userId,
        originalName: doc.originalName,
        version: { $lt: doc.version },
    }).select("_id fileName");

    for (const old of older) {
        await Chunk.deleteMany({ documentId: old._id, userId: doc.userId });
        await fs.unlink(path.join(uploadDir, old.fileName)).catch(() => { });
        await Documents.deleteOne({ _id: old._id, userId: doc.userId });
    }
}

/**
 * @swagger
 * /api/documents:
 *   get:
 *     summary: List your documents, newest first
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Your documents
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 documents:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       originalName:
 *                         type: string
 *                       version:
 *                         type: integer
 *                       status:
 *                         type: string
 *                         enum: [processing, extracted, ready, failed]
 *                       createdAt:
 *                         type: string
 *       401:
 *         description: Not authenticated
 *       500:
 *         description: Failed to retrieve documents
 */
router.get("/", authenticate, async (req, res) => {
    const userId = req.userId;
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }
    try {
        const docs = await Documents.find({ userId }).sort({ createdAt: -1 })
            .select("originalName version status createdAt")
            .lean();

        return res.status(200).json({
            documents: docs.map((d) => ({
                id: String(d._id),
                originalName: d.originalName,
                version: d.version,
                status: d.status,
                createdAt: d.createdAt,
            })),
        });
    } catch (error) {
        console.error("List documents error:", error);
        res.status(500).json({
            message: "Failed to retrieve documents"
        });
    }
});

// File Upload
/**
 * @swagger
 * /api/documents/uploadFiles:
 *   post:
 *     summary: Upload a PDF (a same-name upload creates a new version)
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Uploaded, ingestion started
 *       400:
 *         description: Missing file, not a PDF, or invalid upload
 *       401:
 *         description: Not authenticated
 *       413:
 *         description: File too large
 *       500:
 *         description: Unable to upload document
 */
router.post("/uploadFiles", authenticate, uploadSingle, async (req, res) => {
    let storedPath = req.file?.path;

    try {
        if (!req.file || !storedPath) {
            return res.status(400).json({ message: "Please upload a PDF file" });
        }

        if (!(await hasPdfSignature(storedPath))) {
            await fs.unlink(storedPath).catch(() => { });
            return res.status(400).json({ message: "The uploaded file is not a valid PDF" });
        }

        const userId = new mongoose.Types.ObjectId(req.userId);
        const originalName = path.basename(req.file.originalname).slice(0, 200);

        const latest = await Documents.findOne({ userId, originalName })
            .sort({ version: -1 })
            .select("version");
        const version = (latest?.version ?? 0) + 1;

        const document = await Documents.create({
            userId,
            fileName: req.file.filename, // stored name only, not the full path
            originalName,
            version,
            status: "processing",
        });

        res.status(200).json({
            message: "PDF Uploaded successfully", document: {
                id: document.id,
                fileName: document.originalName,
                version: document.version,
                status: document.status
            }
        })
    } catch (error) {
        console.error("Document upload error:", error);
        if (storedPath) await fs.unlink(storedPath).catch(() => { });
        return res.status(500).json({ message: "Unable to upload document" });
    }
})

//process the documents
/**
 * @swagger
 * /api/documents/{documentId}/process:
 *   post:
 *     summary: Extract text and chunk an uploaded PDF
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *           example: 665f1c2e9b1e8a0012345678
 *     responses:
 *       200:
 *         description: Text extracted and chunks stored
 *       400:
 *         description: Invalid document ID
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Document not found
 *       409:
 *         description: Document has already been processed
 *       422:
 *         description: No extractable text found
 *       500:
 *         description: Unable to process PDF
 */
router.post("/:documentId/process", authenticate, async (req, res) => {
    const userId = req.userId;
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }

    const parsed = documentIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid document ID" });
    }

    const { documentId } = parsed.data;
    let claimed = false;
    try {
        //docs reterival which is owned by the user
        const document = await Documents.findOne({ _id: documentId, userId });
        if (!document) {
            return res.status(404).json({ message: "document not found" });
        }
        if (document.status === "ready") {
            return res.status(409).json({ message: "Document has already been processed" });
        }
        document.status = "processing";
        await document.save();
        claimed = true;

        // Read the privately stored PDF.
        const fileBuffer = await fs.readFile(path.join(uploadDir, document.fileName));

        // Extract text page by page.
        const pages = await extractPdf(fileBuffer);

        // Split the extracted text into chunks.
        const chunks = createChunks(pages);

        if (chunks.length === 0) {
            document.status = "failed";
            await document.save();
            return res.status(422).json({ message: "No extractable text found in this PDF" });
        }

        // Remove any previous chunks if reprocessing.
        await Chunk.deleteMany({ documentId: document._id, userId: document.userId });

        //Storing the new chunks
        await Chunk.insertMany(chunks.map((chunk) => ({
            documentId: document._id,
            userId: document.userId,
            chunkIndex: chunk.chunkIndex,
            pageNumber: chunk.pageNumber,
            content: chunk.content
        })));

        document.status = "extracted";
        await document.save();

        res.status(200).json({
            message: "PDF text extracted successfully",
            documentId: document.id,
            totalPages: pages.length,
            totalChunks: chunks.length,
            status: document.status
        });
    } catch (error) {
        console.error("PDF processing error:", error);

        res.status(500).json({ message: "Unable to process PDF" });
    }
})

//Embed
/**
 * @swagger
 * /api/documents/{documentId}/embed:
 *   post:
 *     summary: Generate embeddings for a document's chunks
 *     description: Requires status "extracted". On success the document becomes "ready" and older versions with the same name are removed.
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[a-fA-F0-9]{24}$'
 *           example: 665f1c2e9b1e8a0012345678
 *     responses:
 *       200:
 *         description: Embeddings generated, document is ready
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Embeddings generated successfully
 *                 documentId:
 *                   type: string
 *                 totalChunks:
 *                   type: integer
 *                   example: 48
 *                 processedChunks:
 *                   type: integer
 *                   example: 48
 *                 dimensions:
 *                   type: integer
 *                   example: 2048
 *                 status:
 *                   type: string
 *                   example: ready
 *       400:
 *         description: Invalid document ID
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Document not found
 *       409:
 *         description: Document must be extracted before embedding
 *       422:
 *         description: No chunks found
 *       500:
 *         description: Unable to generate document embeddings
 */
router.post("/:documentId/embed", authenticate, async (req, res) => {
    const userId = req.userId;
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }

    const parsed = documentIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid document ID" });
    }

    const { documentId } = parsed.data;
    try {
        const document = await Documents.findOne({ _id: documentId, userId });
        if (!document) {
            return res.status(404).json({ message: "document not found" });
        }
        if (document.status !== "extracted") {
            return res.status(409).json({ message: "Document must be extracted before embedding" });
        }

        const chunks = await Chunk.find({
            documentId: document._id,
            userId: document.userId
        }).sort({ chunkIndex: 1 }).select("content").lean();

        if (chunks.length === 0) {
            return res.status(422).json({ message: "No chunks found" })
        }

        const batchSize = 32;
        let processed = 0;
        for (let i = 0; i < chunks.length; i += batchSize) {
            const batch = chunks.slice(i, i + batchSize);
            const embeddings = await generateEmbeddings(batch.map((chunk) => chunk.content), "passage");
            await Chunk.bulkWrite(
                batch.map((chunk, index) => {
                    const embedding = embeddings[index];
                    if (!embedding) throw new Error("Missing embedding in response");
                    return {
                        updateOne: {
                            filter: { _id: chunk._id, documentId: document._id, userId },
                            update: { $set: { embedding } },
                        },
                    };
                })
            );
            processed += batch.length;
        }
        document.status = "ready";
        await document.save();
        await removeOlderVersions(document);
        res.status(200).json({
            message: "Embeddings generated successfully",
            documentId: document.id,
            totalChunks: chunks.length,
            processedChunks: processed,
            dimensions: 2048,
            status: document.status
        })
    } catch (error) {
        console.error("Embedding generation error:", error);

        res.status(500).json({ message: "Unable to generate document embeddings" });
    }
})

//Document Searching
/**
 * @swagger
 * /api/documents/{documentId}/search:
 *   post:
 *     summary: Semantic search inside one of your ready documents
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[a-fA-F0-9]{24}$'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [question]
 *             properties:
 *               question:
 *                 type: string
 *                 maxLength: 2000
 *                 example: What is the notice period in the contract?
 *     responses:
 *       200:
 *         description: Matching chunks (empty when nothing is relevant)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 question:
 *                   type: string
 *                 found:
 *                   type: boolean
 *                 results:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       content:
 *                         type: string
 *                       pageNumber:
 *                         type: integer
 *                       chunkIndex:
 *                         type: integer
 *                       score:
 *                         type: number
 *       400:
 *         description: Invalid document ID or question
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Document not found or not ready
 *       500:
 *         description: Unable to search document
 */
router.post("/:documentId/search", authenticate, async (req, res) => {
    const userId = req.userId;
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }
    const parsed = documentIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid document ID" });
    }
    const body = searchBodySchema.safeParse(req.body);
    if (!body.success) {
        return res.status(400).json({ message: "Provide a question of up to 2000 characters" });
    }
    const { documentId } = parsed.data;
    const { question } = body.data;

    try {
        const document = await Documents.findOne({
            _id: documentId,
            userId,
            status: "ready"
        });

        if (!document) {
            return res.status(404).json({ message: "Document not found" });
        }

        const results = await searchDocument(userId, document.id, question.trim(), 5);
        return res.status(200).json({
            question: question.trim(),
            found: results.length > 0,
            results
        })
    } catch (error) {
        console.error("Semantic search error:", error);

        res.status(500).json({ message: "Unable to search document" });
    }
})

// Delete Document
/**
 * @swagger
 * /api/documents/{documentId}:
 *   delete:
 *     summary: Permanently delete a document, its chunks, embeddings and stored file
 *     tags: [Documents]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: documentId
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[a-fA-F0-9]{24}$'
 *     responses:
 *       200:
 *         description: Document deleted
 *       400:
 *         description: Invalid document ID
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Document not found
 *       500:
 *         description: Unable to delete document
 */
router.delete("/:documentId", authenticate, async (req, res) => {
    const userId = req.userId;
    if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
    }

    const params = documentIdParamsSchema.safeParse(req.params);
    if (!params.success) {
        return res.status(400).json({ message: "Invalid document ID" });
    }
    const { documentId } = params.data;

    try {
        // Ownership is part of the query: someone else's ID looks like a missing document
        const document = await Documents.findOne({ _id: documentId, userId });
        if (!document) {
            return res.status(404).json({ message: "Document not found" });
        }

        // 1. Remove the document row first. Retrieval only reads chunks of
        //    existing "ready" documents, so the content is unreachable from here on.
        await Documents.deleteOne({ _id: document._id, userId });

        // 2. Then remove the chunks (text and embeddings) and the stored PDF
        await Chunk.deleteMany({ documentId: document._id, userId });
        await fs.unlink(path.join(uploadDir, document.fileName)).catch((err: NodeJS.ErrnoException) => {
            if (err.code !== "ENOENT") throw err; // a missing file is fine
        });

        return res.status(200).json({ message: "Document deleted" });
    } catch (error) {
        console.error("Document delete error:", error);
        return res.status(500).json({ message: "Unable to delete document" });
    }
});

export default router;