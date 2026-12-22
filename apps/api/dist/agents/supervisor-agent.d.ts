import { AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { ToolLedgerEntry } from './analysis-context';
import { ArchitectureFinding, ToolFailure } from '../evidence/findings-engine';
export interface DiagnosisResult {
    discovery: string;
    architecture: string;
    quality: string;
    cloudAdvisor: string;
    finalReport: string;
    /** Herramientas ejecutadas o reutilizadas durante el análisis */
    toolLedger?: ToolLedgerEntry[];
    /** Hallazgos verificables con evidencia, estado y confianza */
    findings?: ArchitectureFinding[];
    /** Errores de ejecución de herramientas, separados del diagnóstico */
    technicalLog?: ToolFailure[];
}
export declare class SupervisorAgent {
    private discovery;
    private architecture;
    private quality;
    private cloudAdvisor;
    private orchestrator;
    private onEvent?;
    constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void, defaultRules?: string[]);
    private stage;
    run(projectPath: string, activeRules?: string[]): Promise<DiagnosisResult>;
}
