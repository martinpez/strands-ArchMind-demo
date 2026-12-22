import { AgentEvent } from './orchestrator';
import { LLMMessage, LLMProvider } from './llm-provider';
export interface AdvisorContext {
    projectPath?: string;
    url?: string;
    activeRules?: string[];
}
/**
 * Agente conversacional general: responde preguntas de desarrollo,
 * diseño o stack tecnológico, usando herramientas cuando hacen falta
 * (análisis de proyecto local o revisión de una URL).
 */
export declare class AdvisorAgent {
    private orchestrator;
    private defaultRules;
    /** @param history turnos previos de la conversación (sin el mensaje actual) */
    constructor(llm: LLMProvider, onEvent?: (event: AgentEvent) => void, history?: LLMMessage[], defaultRules?: string[]);
    private buildSystemPrompt;
    run(message: string, context: AdvisorContext): Promise<string>;
}
