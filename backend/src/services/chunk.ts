import { type ExtractedPage } from "./pdf.js";

export interface TextChunk {
    chunkIndex: number;
    pageNumber: number;
    content: string;
}

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;

export function createChunks(pages: ExtractedPage[]): TextChunk[] {
    const chunks: TextChunk[] = [];

    for (const page of pages) {
        const text = page.text.trim();
        if (!text) continue;
        let start = 0;
        while (start < text.length) {
            let end = Math.min(start + CHUNK_SIZE, text.length)

            //ending at a word bound
            if (end < text.length) {
                const lastSpace = text.lastIndexOf(" ", end);
                if (lastSpace > start) {
                    end = lastSpace
                }
            }

            const content = text.slice(start, end).trim();

            if (content) {
                chunks.push({
                    chunkIndex: chunks.length,
                    pageNumber: page.pageNumber,
                    content
                })
            }

            if (end >= text.length) break;
            start = Math.max(end - CHUNK_OVERLAP, start + 1);
        }
    }

    return chunks
}