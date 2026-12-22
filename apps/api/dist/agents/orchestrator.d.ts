import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { ConnectionHook } from './connection-hook';
import { SharedAnalysisContext } from './analysis-context';
export interface AgentEvent {
    type: 'status' | 'tool_start' | 'tool_end' | 'tool_error';
    agent?: string;
    message: string;
    toolName?: string;
    data?: unknown;
}
export interface OrchestratorOptions {
    llm: LLMProvider;
    memory?: ShortTermMemory;
    hooks?: ConnectionHook[];
    maxIterations?: number;
    onEvent?: (event: AgentEvent) => void;
    agentName?: string;
}
export declare class AgentOrchestrator {
    private llm;
    private memory;
    private hooks;
    private maxIterations;
    private onEvent?;
    private agentName;
    constructor(options: OrchestratorOptions);
    private emit;
    run(userMessage: string, projectPath: string, sharedContext?: SharedAnalysisContext): Promise<string>;
    private parseToolCall;
}
/**
 * Lee una llamada a herramienta del texto del modelo. Acepta el formato del prompt
 * (TOOL: nombre {json}) y el formato nativo DSML que a veces devuelve el modelo.
 */
export declare function parseToolCallText(response: string): {
    name: string;
    args: Record<string, unknown>;
} | null;
