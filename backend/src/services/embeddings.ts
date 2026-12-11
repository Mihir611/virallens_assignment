import { EMBEDDING_DIMENSIONS } from "../config/embedding.js";
export type EmbeddingInputType = "passage" | "query";
interface EmbeddingResponse {
    data: {
        index: number,
        embedding: number[]
    }[];
}

const MAX_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function getConfig() {
    const apiKey = process.env.NVIDIA_API_KEY;
    const baseUrl = process.env.NVIDIA_BASE_URL;
    const model = process.env.NVIDIA_EMBEDDING_MODEL;
    if (!apiKey || !baseUrl || !model) {
        throw new Error("NVIDIA_API_KEY, NVIDIA_BASE_URL and NVIDIA_EMBEDDING_MODEL must be configured");
    }
    return { apiKey, baseUrl, model };
}

export async function generateEmbeddings(texts: string[], inputType: EmbeddingInputType): Promise<number[][]> {
    if (texts.length === 0) return [];
    const { apiKey, baseUrl, model } = getConfig();

    for (let attempt = 1; ; attempt++) {
        const response = await fetch(`${baseUrl}/embeddings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model,
                input: texts,
                input_type: inputType,
                modality: "text",
                encoding_format: "float"
            }),
            signal: AbortSignal.timeout(60_000),
        })

        if (response.ok) {
            const result = (await response.json()) as EmbeddingResponse;
            if (!Array.isArray(result.data) || result.data.length !== texts.length) {
                throw new Error("Invalid embedding response from NVIDIA");
            }

            return [...result.data]
                .sort((a, b) => a.index - b.index)
                .map((item) => {
                    const v = item.embedding;
                    if (!Array.isArray(v)) {
                        throw new Error("Embedding missing from response");
                    }
                    if (v.length !== EMBEDDING_DIMENSIONS) {
                        throw new Error(`Expected ${EMBEDDING_DIMENSIONS} dimensions, model returned ${v.length}`);
                    }
                    if (!v.every(Number.isFinite)) {
                        throw new Error("Embedding contains non-numeric values");
                    }
                    return v;
                });
        }

        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt >= MAX_ATTEMPTS) {
            const errorText = await response.text();
            throw new Error(`NVIDIA embedding API error (${response.status}): ${errorText}`);
        }
        await sleep(1000 * 2 ** (attempt - 1));
    }
}