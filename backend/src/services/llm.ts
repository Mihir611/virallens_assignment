// import { getChatConfig } from "../config/nvidia.js";

// interface ChatMessage {
//     role: "system" | "user";
//     content: string;
// }

// const MAX_ATTEMPTS = 2;
// const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// const stripThinking = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/g, "");

// export async function generateChat(messages: ChatMessage[]): Promise<string> {
//     const { apiKey, baseUrl, model } = getChatConfig();

//     for (let attempt = 1; ; attempt++) {
//         const response = await fetch(`${baseUrl}/chat/completions`, {
//             method: "POST",
//             headers: {
//                 Authorization: `Bearer ${apiKey}`,
//                 "Content-Type": "application/json",
//             },
//             body: JSON.stringify({
//                 model,
//                 messages,
//                 temperature: 0.1,
//                 max_tokens: 1024,
//             }),
//             signal: AbortSignal.timeout(90_000),
//         });

//         if (response.ok) {
//             const result = (await response.json()) as {
//                 choices?: { message?: { content?: string | null } }[];
//             };
//             const content = result.choices?.[0]?.message?.content;
//             if (typeof content !== "string") throw new Error("Invalid chat response from NVIDIA");
//             return stripThinking(content);
//         }

//         const retryable = response.status === 429 || response.status >= 500;
//         if (!retryable || attempt >= MAX_ATTEMPTS) {
//             const errorText = await response.text();
//             throw new Error(`NVIDIA chat API error (${response.status}): ${errorText}`);
//         }
//         await sleep(1000 * 2 ** (attempt - 1));
//     }
// }


import { getChatConfig } from "../config/nvidia.js";

interface ChatMessage {
    role: "system" | "user";
    content: string;
}

interface NVIDIAResponse {
    choices?: {
        finish_reason?: string | null;
        message?: {
            content?: unknown;
            reasoning_content?: unknown;
        };
    }[];
    error?: {
        message?: string;
        type?: string;
    };
}

const MAX_ATTEMPTS = 2;

const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

const stripThinking = (text: string) =>
    text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

function extractContent(content: unknown): string | null {
    if (typeof content === "string") {
        return content.trim() || null;
    }

    // Some compatible APIs return content as an array of text blocks.
    if (Array.isArray(content)) {
        const text = content
            .map((part) => {
                if (
                    typeof part === "object" &&
                    part !== null &&
                    "text" in part &&
                    typeof part.text === "string"
                ) {
                    return part.text;
                }
                return "";
            })
            .join("")
            .trim();

        return text || null;
    }

    return null;
}

export async function generateChat(
    messages: ChatMessage[]
): Promise<string> {
    const { apiKey, baseUrl, model } = getChatConfig();

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                messages,
                temperature: 0.1,
                max_tokens: 2048,
                chat_template_kwargs: {
                    enable_thinking: false,
                },
            }),
            signal: AbortSignal.timeout(90_000),
        });

        const rawBody = await response.text();

        if (!response.ok) {
            const retryable =
                response.status === 429 || response.status >= 500;

            if (retryable && attempt < MAX_ATTEMPTS) {
                await sleep(1000 * 2 ** (attempt - 1));
                continue;
            }

            throw new Error(
                `NVIDIA API error (${response.status}): ${rawBody.slice(0, 2000)}`
            );
        }

        let result: NVIDIAResponse;

        try {
            result = JSON.parse(rawBody) as NVIDIAResponse;
        } catch {
            throw new Error(
                `NVIDIA returned invalid JSON: ${rawBody.slice(0, 2000)}`
            );
        }

        const choice = result.choices?.[0];
        const content = extractContent(choice?.message?.content);

        if (!content) {
            console.error("Unexpected NVIDIA response:", {
                model,
                responseKeys: Object.keys(result),
                choiceCount: result.choices?.length,
                finishReason: choice?.finish_reason,
                message: choice?.message,
                error: result.error,
                rawBody: rawBody.slice(0, 3000),
            });

            throw new Error(
                `NVIDIA response contained no usable message content. ` +
                `Finish reason: ${choice?.finish_reason ?? "unknown"}`
            );
        }

        const answer = stripThinking(content);

        if (!answer) {
            throw new Error("NVIDIA returned an empty answer after processing.");
        }

        return answer;
    }

    throw new Error("NVIDIA chat request failed after retries.");
}
