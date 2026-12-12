const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

export async function apiRequest<T>(
    path: string,
    options: RequestInit = {},
    token?: string
): Promise<T> {
    const headers = new Headers(options.headers);

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    // Let the browser set the multipart boundary for FormData.
    if (!(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
    }

    let response: Response;
    try {
        response = await fetch(`${API_URL}${path}`, {
            ...options,
            headers
        });
    } catch {
        throw new ApiError("Could not reach the server", 0);
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        // Rate limiter responses use "error", everything else uses "message"
        const message =
            data.message || data.error || `Request failed (${response.status})`;
        throw new ApiError(message, response.status);
    }

    return data as T;
}