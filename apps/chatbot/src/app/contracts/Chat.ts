import { DiagnosisResult } from './DiagnosisResult';

export interface McpServerInfo {
  name: string;
  description: string;
  transport: string;
  tools: string[];
  connected: boolean;
}

export interface McpStatus {
  llm: {
    connected: boolean;
    baseUrl: string;
    model: string;
  };
  mcpServers: McpServerInfo[];
}

export type ChatEventType =
  | 'status'
  | 'tool_start'
  | 'tool_end'
  | 'tool_error'
  | 'final'
  | 'error';

/** Evento emitido por el backend por SSE (chat o diagnóstico). */
export interface ChatEvent {
  type: ChatEventType;
  agent?: string;
  message?: string;
  toolName?: string;
  content?: string;
  result?: DiagnosisResult;
  reportId?: number;
  data?: unknown;
}

export interface ToolActivity {
  agent: string;
  toolName: string;
  message: string;
  state: 'running' | 'done' | 'error';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  trace?: ToolActivity[];
  /** Informe por agente, presente cuando la respuesta es un diagnóstico completo */
  report?: DiagnosisResult;
  /** Identificador del informe guardado, para exportarlo en markdown */
  reportId?: number;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}
