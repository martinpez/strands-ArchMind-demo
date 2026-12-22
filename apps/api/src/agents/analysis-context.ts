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

const MAX_CONTEXT_CHARS = 4000;

/**
 * Contexto compartido de un análisis: guarda los resultados de herramientas
 * para que los agentes no vuelvan a ejecutarlas con los mismos argumentos.
 */
export class SharedAnalysisContext {
  private entries = new Map<string, ContextEntry>();
  private ledger: ToolLedgerEntry[] = [];
  private failures: ToolFailure[] = [];

  constructor(readonly projectPath: string) {}

  has(tool: string, args: Record<string, unknown>): boolean {
    return this.entries.has(keyOf(tool, args));
  }

  get(tool: string, args: Record<string, unknown>): ContextEntry | undefined {
    return this.entries.get(keyOf(tool, args));
  }

  recordExecuted(tool: string, args: Record<string, unknown>, result: unknown, agent: string, durationMs: number): void {
    this.entries.set(keyOf(tool, args), { tool, args, result, agent });
    this.ledger.push({ tool, args, agent, status: 'executed', durationMs });
  }

  recordReused(tool: string, args: Record<string, unknown>, agent: string): void {
    const entry = this.get(tool, args);
    this.ledger.push({ tool, args, agent, status: 'reused', source: entry?.agent });
  }

  /** Bloque de texto para el prompt: resultados ya disponibles y el agente que los obtuvo. */
  describe(): string {
    if (this.entries.size === 0) return '';

    const lines = [...this.entries.values()].map((entry) => {
      const text = JSON.stringify(entry.result, null, 2) ?? '';
      const shown = text.length > MAX_CONTEXT_CHARS ? `${text.slice(0, MAX_CONTEXT_CHARS)}… (truncado)` : text;
      return `- ${entry.tool} (obtenido por ${entry.agent}) con ${JSON.stringify(entry.args)}:\n${shown}`;
    });

    return [
      'CONTEXTO COMPARTIDO: resultados ya obtenidos en este análisis.',
      'No vuelvas a llamar una herramienta con los mismos argumentos; usa estos resultados.',
      ...lines,
    ].join('\n');
  }

  recordFailed(tool: string, args: Record<string, unknown>, agent: string, message: string): void {
    this.failures.push({ tool, agent, args, message });
    this.ledger.push({ tool, args, agent, status: 'failed', error: message });
  }

  /** Resultados exitosos, en el orden en que se obtuvieron. */
  getObservations(): Array<{ tool: string; agent: string; args: Record<string, unknown>; result: unknown }> {
    return [...this.entries.values()].map(({ tool, agent, args, result }) => ({ tool, agent, args, result }));
  }

  getFailures(): ToolFailure[] {
    return [...this.failures];
  }

  getLedger(): ToolLedgerEntry[] {
    return [...this.ledger];
  }
}

/** Clave estable: mismo nombre y mismos argumentos (sin importar el orden de las claves). */
function keyOf(tool: string, args: Record<string, unknown>): string {
  const sorted = Object.keys(args)
    .sort()
    .map((k) => [k, args[k]]);
  return `${tool}:${JSON.stringify(sorted)}`;
}
