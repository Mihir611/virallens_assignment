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
    version: number;
    status: DocumentStatus;
    createdAt?: string;
}

// Matches the citations returned by POST /api/chat
export interface Citation {
    ref: number;
    documentId: string;
    documentName: string;
    version: number;
    pageNumber: number;
    snippet: string;
}

export interface ChatMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    citations?: Citation[];
}

export type AuthMode = "login" | "register";

export interface AuthFields {
    name: string;
    email: string;
    password: string;
}

// API response shapes
export interface AuthResponse {
    message: string;
    data: {
        token: string;
        user: User;
    };
}

export interface DocumentsResponse {
    documents: UserDocument[];
}

export interface UploadResponse {
    message: string;
    document: { id: string };
}

export interface ChatResponse {
    question: string;
    found: boolean;
    answer: string;
    citations: Citation[];
}