/** Resultado exitoso de una herramienta dentro de un análisis. */
interface ContextEntry {
    tool: string;
    args: Record<string, unknown>;
    result: unknown;
    agent: string;
}
export interface ToolLedgerEntry {
    tool: string;
    args: Record<string, unknown>;
    agent: string;
    status: 'executed' | 'reused' | 'failed';
    durationMs?: number;
    /** Agente que produjo el resultado reutilizado */
    source?: string;
    /** Mensaje de error, cuando la herramienta falló */
    error?: string;
}
export interface ToolFailure {
    tool: string;
    agent: string;
    args: Record<string, unknown>;
    message: string;
}
/**
 * Contexto compartido de un análisis: guarda los resultados de herramientas
 * para que los agentes no vuelvan a ejecutarlas con los mismos argumentos.
 */
export declare class SharedAnalysisContext {
    readonly projectPath: string;
    private entries;
    private ledger;
    private failures;
    constructor(projectPath: string);
    has(tool: string, args: Record<string, unknown>): boolean;
    get(tool: string, args: Record<string, unknown>): ContextEntry | undefined;
    recordExecuted(tool: string, args: Record<string, unknown>, result: unknown, agent: string, durationMs: number): void;
    recordReused(tool: string, args: Record<string, unknown>, agent: string): void;
    /** Bloque de texto para el prompt: resultados ya disponibles y el agente que los obtuvo. */
    describe(): string;
    recordFailed(tool: string, args: Record<string, unknown>, agent: string, message: string): void;
    /** Resultados exitosos, en el orden en que se obtuvieron. */
    getObservations(): Array<{
        tool: string;
        agent: string;
        args: Record<string, unknown>;
        result: unknown;
    }>;
    getFailures(): ToolFailure[];
    getLedger(): ToolLedgerEntry[];
}
export {};
