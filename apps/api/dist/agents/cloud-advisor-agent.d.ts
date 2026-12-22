import { AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SharedAnalysisContext } from './analysis-context';
export declare class CloudAdvisorAgent {
    private orchestrator;
    private defaultRules;
    constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void, defaultRules?: string[]);
    private buildSystemPrompt;
    /** @param consolidated modelo arquitectónico consolidado (inventario + arquitectura) */
    run(projectPath: string, context: SharedAnalysisContext, consolidated: string, activeRules?: string[]): Promise<string>;
}
