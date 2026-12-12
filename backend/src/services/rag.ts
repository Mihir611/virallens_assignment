import mongoose from "mongoose";
import Chunk from "../models/Chunk.js";
import Documents from "../models/Documents.js";
import { generateEmbeddings } from "./embeddings.js";

interface SearchResult {
    content: string;
    pageNumber: number;
    chunkIndex: number;
    score: number;
}

export interface Excerpt extends SearchResult {
    documentId: string;
    documentName: string;
    version: number;
}

const MIN_SCORE = Number(process.env.SEARCH_MIN_SCORE ?? 0.6);

export async function searchDocument(userId: string, documentId: string, question: string, limit = 6): Promise<SearchResult[]> {
    //converting query into embeddings
    const [queryVector] = await generateEmbeddings([question], "query");
    if (!queryVector) throw new Error("Failed to generate query embeddings");

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const documentObjectId = new mongoose.Types.ObjectId(documentId);

    // Searching chunks belonging to the logged in user
    const results = await Chunk.aggregate([
        {
            $vectorSearch: {
                index: "vector_index",
                path: "embedding",
                queryVector,
                numCandidates: 100,
                limit,
                filter: {
                    userId: { $eq: userObjectId },
                    documentId: { $eq: documentObjectId }
                }
            }
        },
        {
            $project: {
                _id: 1,
                content: 1,
                pageNumber: 1,
                chunkIndex: 1,
                score: {
                    $meta: "vectorSearchScore"
                }
            }
        }
    ]);
    console.log(
        "vector search:",
        results.length,
        "raw results, scores:",
        results.map((r) => r.score.toFixed(3))
    );
    return results.filter((r) => r.score >= MIN_SCORE);
}

export async function searchUserDocuments(userId: string, question: string, limit = 6, documentIds?: string[]): Promise<Excerpt[]> {
    const ready = await Documents.find({ userId, status: "ready" })
        .select("_id originalName version")
        .lean();

    const latest = new Map<string, (typeof ready)[number]>();
    for (const d of ready) {
        const current = latest.get(d.originalName);
        if (!current || d.version > current.version) latest.set(d.originalName, d);
    }
    const docs = [...latest.values()];
    if (docs.length === 0) return [];

    const allowed = documentIds ? docs.filter((d) => documentIds.includes(String(d._id))) : docs;
    if(allowed.length === 0) return [];
    const byId = new Map(docs.map((d) => [String(d._id), d]));

    const [queryVector] = await generateEmbeddings([question], "query");
    if (!queryVector) throw new Error("Failed to generate query embedding");

    const rows = await Chunk.aggregate<
        SearchResult & { documentId: mongoose.Types.ObjectId }
    >([
        {
            $vectorSearch: {
                index: "vector_index",
                path: "embedding",
                queryVector,
                numCandidates: Math.max(limit * 20, 100),
                limit,
                filter: {
                    userId: { $eq: new mongoose.Types.ObjectId(userId) },
                    documentId: { $in: docs.map((d) => d._id) },
                },
            },
        },
        {
            $project: {
                _id: 0,
                documentId: 1,
                content: 1,
                pageNumber: 1,
                chunkIndex: 1,
                score: { $meta: "vectorSearchScore" },
            },
        },
    ]);

    return rows
        .filter((r) => r.score >= MIN_SCORE)
        .flatMap((r) => {
            const doc = byId.get(String(r.documentId));
            if (!doc) return [];
            return [{
                content: r.content,
                pageNumber: r.pageNumber,
                chunkIndex: r.chunkIndex,
                score: r.score,
                documentId: String(r.documentId),
                documentName: doc.originalName,
                version: doc.version,
            }];
        });
}