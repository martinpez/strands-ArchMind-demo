"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OpenAICompatibleProvider = exports.BaseLLMProvider = void 0;
exports.buildHeaders = buildHeaders;
exports.createLLMProvider = createLLMProvider;
const crypto_1 = require("crypto");
/**
 * Proveedor base (mock para desarrollo).
 * Útil cuando no hay un modelo local disponible.
 */
class BaseLLMProvider {
    async complete(messages) {
        const lastUser = messages[messages.length - 1]?.content || '';
        return `🔧 [MOCK LLM] Recibí tu mensaje: "${lastUser.substring(0, 80)}..."\n\nConfigure un proveedor LLM real (Ollama, Bedrock, etc.) para obtener diagnósticos generados por IA.`;
    }
}
exports.BaseLLMProvider = BaseLLMProvider;
/**
 * Encabezados para llamar al modelo. Con clave, se envía Authorization.
 * El gateway de OpenCode (opencode.ai) exige además un User-Agent y un id de sesión
 * (x-opencode-session) para enrutar la petición.
 */
function buildHeaders(baseUrl, apiKey, sessionId) {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
    }
    if (isOpenCodeGateway(baseUrl)) {
        headers['User-Agent'] = 'opencode/1.0';
        headers['x-opencode-session'] = sessionId ?? (0, crypto_1.randomUUID)();
    }
    return headers;
}
function isOpenCodeGateway(baseUrl) {
    try {
        return new URL(baseUrl).hostname.endsWith('opencode.ai');
    }
    catch {
        return false;
    }
}
/** Crea el proveedor con la configuración de apps/api/.env (LLM_BASE_URL, LLM_MODEL, LLM_API_KEY). */
function createLLMProvider() {
    return new OpenAICompatibleProvider(process.env.LLM_BASE_URL, process.env.LLM_MODEL, process.env.LLM_API_KEY);
}
/**
 * Proveedor para modelos servidos con API compatible con OpenAI
 * (/v1/chat/completions). Funciona con LM Studio, Ollama (endpoint /v1),
 * vLLM, llama.cpp server, etc.
 */
class OpenAICompatibleProvider {
    baseUrl;
    model;
    apiKey;
    sessionId = (0, crypto_1.randomUUID)();
    constructor(baseUrl = 'http://localhost:1234/v1', model = 'qwen3.5-9b-deepseek-v4-flash', apiKey) {
        this.baseUrl = baseUrl;
        this.model = model;
        this.apiKey = apiKey || undefined;
    }
    async complete(messages) {
        const res = await fetch(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: buildHeaders(this.baseUrl, this.apiKey, this.sessionId),
            body: JSON.stringify({
                model: this.model,
                messages: messages.map(m => ({ role: m.role, content: m.content })),
                stream: false,
            }),
        });
        const data = (await res.json());
        if (data.error) {
            return `Error del modelo: ${data.error.message ?? 'desconocido'}`;
        }
        return data.choices?.[0]?.message?.content || 'Sin respuesta';
    }
}
exports.OpenAICompatibleProvider = OpenAICompatibleProvider;
//# sourceMappingURL=llm-provider.js.map