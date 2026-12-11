function requireEnv(name: string): string {
    const value = process.env[name];
    if(!value) throw new Error(`${name} must be configured`);
    return value;
}

export function getNvidiaConfig() {
    return {
        apiKey: requireEnv("NVIDIA_API_KEY"),
        baseUrl: requireEnv("NVIDIA_BASE_URL").replace(/\/+$/, ""),
    }
}

export function getChatConfig() {
    return { ...getNvidiaConfig(), model: requireEnv("NVIDIA_CHAT_MODEL")};
}

export function getEmbeddingConfig() {
    return { ...getNvidiaConfig(), model: requireEnv("NVIDIA_EMBEDDING_MODEL") };
}