export interface LLMMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export interface LLMProvider {
    complete(messages: LLMMessage[]): Promise<string>;
}
/**
 * Proveedor base (mock para desarrollo).
 * Útil cuando no hay un modelo local disponible.
 */
export declare class BaseLLMProvider implements LLMProvider {
    complete(messages: LLMMessage[]): Promise<string>;
}
/**
 * Encabezados para llamar al modelo. Con clave, se envía Authorization.
 * El gateway de OpenCode (opencode.ai) exige además un User-Agent y un id de sesión
 * (x-opencode-session) para enrutar la petición.
 */
export declare function buildHeaders(baseUrl: string, apiKey?: string, sessionId?: string): Record<string, string>;
/** Crea el proveedor con la configuración de apps/api/.env (LLM_BASE_URL, LLM_MODEL, LLM_API_KEY). */
export declare function createLLMProvider(): OpenAICompatibleProvider;
/**
 * Proveedor para modelos servidos con API compatible con OpenAI
 * (/v1/chat/completions). Funciona con LM Studio, Ollama (endpoint /v1),
 * vLLM, llama.cpp server, etc.
 */
export declare class OpenAICompatibleProvider implements LLMProvider {
    private baseUrl;
    private model;
    private apiKey?;
    private sessionId;
    constructor(baseUrl?: string, model?: string, apiKey?: string);
    complete(messages: LLMMessage[]): Promise<string>;
}
