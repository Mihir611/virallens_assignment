
export interface User {
    id?: string;
    _id?: string;
    name: string;
    email: string;
}

export type DocumentStatus =
    | "processing"
    | "extracted"
    | "ready"
    | "failed";

export interface UserDocument {
    id: string;
    originalName: string;
    filename: string;
    version: number;
    status: DocumentStatus;
    createdAt?: string;
}

export interface Citation {
    sourceId: string;
    pageNumber: number;
    chunkIndex: number;
    score: number;
    excerpt: string;
}

export interface ChatMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    citations?: Citation[];
}
