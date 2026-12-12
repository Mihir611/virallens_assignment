import { useCallback, useState } from "react";

import { ApiError, apiRequest } from "@/lib/api";
import type { ChatMessage, ChatResponse } from "@/types";

export function useChat(
    token: string,
    documentId: string,
    onUnauthorized: () => void
) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const send = useCallback(
        async (question: string) => {
            const text = question.trim();
            if (!text || sending) return;

            setMessages((previous) => [
                ...previous,
                { id: crypto.randomUUID(), role: "user", content: text }
            ]);
            setSending(true);
            setError("");

            try {
                const result = await apiRequest<ChatResponse>(
                    "/chat",
                    {
                        method: "POST",
                        body: JSON.stringify({
                            question: text,
                            documentIds: [documentId]
                        })
                    },
                    token
                );

                setMessages((previous) => [
                    ...previous,
                    {
                        id: crypto.randomUUID(),
                        role: "assistant",
                        content: result.answer,
                        citations: result.citations
                    }
                ]);
            } catch (err) {
                if (err instanceof ApiError && err.status === 401) {
                    onUnauthorized();
                    return;
                }
                setError(err instanceof Error ? err.message : "Chat request failed");
            } finally {
                setSending(false);
            }
        },
        [token, documentId, sending, onUnauthorized]
    );

    return { messages, sending, error, send };
}
