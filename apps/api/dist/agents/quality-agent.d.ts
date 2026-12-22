import { AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SharedAnalysisContext } from './analysis-context';
export declare class QualityAgent {
    private orchestrator;
    constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void);
    run(projectPath: string, context: SharedAnalysisContext, inventory?: string): Promise<string>;
}
