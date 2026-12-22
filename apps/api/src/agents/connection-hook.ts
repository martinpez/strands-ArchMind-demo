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
export class LoggingConnectionHook implements ConnectionHook {
  async execute(context: HookContext): Promise<HookContext> {
    console.log(`🪝 [Hook] ${context.step} ${context.toolName ? `tool=${context.toolName}` : ''}`);
    return context;
  }
}

/**
 * Hook que añade el prompt del sistema antes de llamar al LLM si no existe.
 */
export class SystemPromptHook implements ConnectionHook {
  private systemPrompt: string;

  constructor(systemPrompt: string) {
    this.systemPrompt = systemPrompt;
  }

  async execute(context: HookContext): Promise<HookContext> {
    if (context.step === 'before_llm') {
      const hasSystem = context.messages.some(m => m.role === 'system');
      if (!hasSystem) {
        context.messages.unshift({
          role: 'system',
          content: this.systemPrompt,
        });
      }
    }
    return context;
  }
}