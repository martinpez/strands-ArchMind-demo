import { AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SharedAnalysisContext } from './analysis-context';
export declare class CloudAdvisorAgent {
    private orchestrator;
    constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void);
    /** @param consolidated modelo arquitectónico consolidado (inventario + arquitectura) */
    run(projectPath: string, context: SharedAnalysisContext, consolidated: string): Promise<string>;
}
