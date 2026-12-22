import { LLMMessage } from './llm-provider';
export interface HookContext {
    step: 'before_llm' | 'after_llm' | 'before_tool' | 'after_tool';
    messages: LLMMessage[];
    toolName?: string;
    toolArgs?: Record<string, unknown>;
    toolResult?: unknown;
}
export interface ConnectionHook {
    execute(context: HookContext): Promise<HookContext> | HookContext;
}
/**
 * Hook de logging: imprime por consola cada paso del ciclo ReAct.
 */
export declare class LoggingConnectionHook implements ConnectionHook {
    execute(context: HookContext): Promise<HookContext>;
}
/**
 * Hook que añade el prompt del sistema antes de llamar al LLM si no existe.
 */
export declare class SystemPromptHook implements ConnectionHook {
    private systemPrompt;
    constructor(systemPrompt: string);
    execute(context: HookContext): Promise<HookContext>;
}
