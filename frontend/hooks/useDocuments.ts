import { useCallback, useEffect, useState } from "react";

import { ApiError, apiRequest } from "@/lib/api";
import type { DocumentsResponse, UploadResponse, UserDocument } from "@/types";

export function useDocuments(token: string, onUnauthorized: () => void) {
    const [documents, setDocuments] = useState<UserDocument[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleError = useCallback(
        (err: unknown, fallback: string) => {
            // Expired or invalid session: sign the user out
            if (err instanceof ApiError && err.status === 401) {
                onUnauthorized();
                return;
            }
            setError(err instanceof Error ? err.message : fallback);
        },
        [onUnauthorized]
    );

    const load = useCallback(async () => {
        try {
            const result = await apiRequest<DocumentsResponse>(
                "/documents",
                {},
                token
            );
            setDocuments(result.documents);
        } catch (err) {
            handleError(err, "Could not load documents");
        }
    }, [token, handleError]);

    useEffect(() => {
        if (!token) {
            // Never keep one user's documents in memory after sign-out
            setDocuments([]);
            setSelectedId(null);
            setError("");
            return;
        }

        void load();
    }, [token, load]);

    const select = useCallback((id: string) => {
        setSelectedId(id);
        setError("");
    }, []);

    const upload = useCallback(
        async (file: File) => {
            if (file.type !== "application/pdf") {
                setError("Please select a PDF file.");
                return;
            }

            setUploading(true);
            setError("");

            try {
                const formData = new FormData();
                formData.append("file", file);

                const uploaded = await apiRequest<UploadResponse>(
                    "/documents/uploadFiles",
                    { method: "POST", body: formData },
                    token
                );

                const documentId = uploaded.document.id;
                if (!documentId) {
                    throw new Error("Document ID missing from upload response");
                }

                // Extract and chunk the PDF
                await apiRequest(
                    `/documents/${documentId}/process`,
                    { method: "POST" },
                    token
                );

                // Generate and store embeddings
                await apiRequest(
                    `/documents/${documentId}/embed`,
                    { method: "POST" },
                    token
                );

                await load();
                setSelectedId(documentId);
            } catch (err) {
                handleError(err, "Upload or processing failed");
                await load();
            } finally {
                setUploading(false);
            }
        },
        [token, load, handleError]
    );

    const remove = useCallback(
        async (id: string) => {
            setDeletingId(id);
            setError("");

            try {
                await apiRequest<{ message: string }>(
                    `/documents/${id}`,
                    { method: "DELETE" },
                    token
                );

                // Update the UI right away, then confirm with the server's list
                setDocuments((previous) => previous.filter((doc) => doc.id !== id));
                setSelectedId((current) => (current === id ? null : current));
                await load();
            } catch (err) {
                handleError(err, "Could not delete the document");
                await load();
            } finally {
                setDeletingId(null);
            }
        },
        [token, load, handleError]
    );

    // Always derived from the latest list, so it never goes stale
    const selectedDocument =
        documents.find((doc) => doc.id === selectedId) ?? null;

    return {
        documents,
        selectedDocument,
        select,
        upload,
        remove,
        deletingId,
        uploading,
        error,
        clearError: () => setError("")
    };
}
