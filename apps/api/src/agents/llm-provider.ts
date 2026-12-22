import { randomUUID } from 'crypto';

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
export class BaseLLMProvider implements LLMProvider {
  async complete(messages: LLMMessage[]): Promise<string> {
    const lastUser = messages[messages.length - 1]?.content || '';
    return `🔧 [MOCK LLM] Recibí tu mensaje: "${lastUser.substring(0, 80)}..."\n\nConfigure un proveedor LLM real (Ollama, Bedrock, etc.) para obtener diagnósticos generados por IA.`;
  }
}

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

/**
 * Encabezados para llamar al modelo. Con clave, se envía Authorization.
 * El gateway de OpenCode (opencode.ai) exige además un User-Agent y un id de sesión
 * (x-opencode-session) para enrutar la petición.
 */
export function buildHeaders(baseUrl: string, apiKey?: string, sessionId?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  if (isOpenCodeGateway(baseUrl)) {
    headers['User-Agent'] = 'opencode/1.0';
    headers['x-opencode-session'] = sessionId ?? randomUUID();
  }

  return headers;
}

function isOpenCodeGateway(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.endsWith('opencode.ai');
  } catch {
    return false;
  }
}

/** Crea el proveedor con la configuración de apps/api/.env (LLM_BASE_URL, LLM_MODEL, LLM_API_KEY). */
export function createLLMProvider(): OpenAICompatibleProvider {
  return new OpenAICompatibleProvider(
    process.env.LLM_BASE_URL,
    process.env.LLM_MODEL,
    process.env.LLM_API_KEY
  );
}

/**
 * Proveedor para modelos servidos con API compatible con OpenAI
 * (/v1/chat/completions). Funciona con LM Studio, Ollama (endpoint /v1),
 * vLLM, llama.cpp server, etc.
 */
export class OpenAICompatibleProvider implements LLMProvider {
  private baseUrl: string;
  private model: string;
  private apiKey?: string;
  private sessionId = randomUUID();

  constructor(
    baseUrl: string = 'http://localhost:1234/v1',
    model: string = 'qwen3.5-9b-deepseek-v4-flash',
    apiKey?: string
  ) {
    this.baseUrl = baseUrl;
    this.model = model;
    this.apiKey = apiKey || undefined;
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: buildHeaders(this.baseUrl, this.apiKey, this.sessionId),
      body: JSON.stringify({
        model: this.model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: false,
      }),
    });

    const data = (await res.json()) as ChatCompletionResponse;

    if (data.error) {
      return `Error del modelo: ${data.error.message ?? 'desconocido'}`;
    }

    return data.choices?.[0]?.message?.content || 'Sin respuesta';
  }
}
