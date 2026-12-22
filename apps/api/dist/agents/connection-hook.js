"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemPromptHook = exports.LoggingConnectionHook = void 0;
/**
 * Hook de logging: imprime por consola cada paso del ciclo ReAct.
 */
class LoggingConnectionHook {
    async execute(context) {
        console.log(`🪝 [Hook] ${context.step} ${context.toolName ? `tool=${context.toolName}` : ''}`);
        return context;
    }
}
exports.LoggingConnectionHook = LoggingConnectionHook;
/**
 * Hook que añade el prompt del sistema antes de llamar al LLM si no existe.
 */
class SystemPromptHook {
    systemPrompt;
    constructor(systemPrompt) {
        this.systemPrompt = systemPrompt;
    }
    async execute(context) {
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
exports.SystemPromptHook = SystemPromptHook;
//# sourceMappingURL=connection-hook.js.map