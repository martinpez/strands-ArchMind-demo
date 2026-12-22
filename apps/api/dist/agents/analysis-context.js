"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SharedAnalysisContext = void 0;
const MAX_CONTEXT_CHARS = 4000;
/**
 * Contexto compartido de un análisis: guarda los resultados de herramientas
 * para que los agentes no vuelvan a ejecutarlas con los mismos argumentos.
 */
class SharedAnalysisContext {
    projectPath;
    entries = new Map();
    ledger = [];
    failures = [];
    constructor(projectPath) {
        this.projectPath = projectPath;
    }
    has(tool, args) {
        return this.entries.has(keyOf(tool, args));
    }
    get(tool, args) {
        return this.entries.get(keyOf(tool, args));
    }
    recordExecuted(tool, args, result, agent, durationMs) {
        this.entries.set(keyOf(tool, args), { tool, args, result, agent });
        this.ledger.push({ tool, args, agent, status: 'executed', durationMs });
    }
    recordReused(tool, args, agent) {
        const entry = this.get(tool, args);
        this.ledger.push({ tool, args, agent, status: 'reused', source: entry?.agent });
    }
    /** Bloque de texto para el prompt: resultados ya disponibles y el agente que los obtuvo. */
    describe() {
        if (this.entries.size === 0)
            return '';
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
    recordFailed(tool, args, agent, message) {
        this.failures.push({ tool, agent, args, message });
        this.ledger.push({ tool, args, agent, status: 'failed', error: message });
    }
    /** Resultados exitosos, en el orden en que se obtuvieron. */
    getObservations() {
        return [...this.entries.values()].map(({ tool, agent, args, result }) => ({ tool, agent, args, result }));
    }
    getFailures() {
        return [...this.failures];
    }
    getLedger() {
        return [...this.ledger];
    }
}
exports.SharedAnalysisContext = SharedAnalysisContext;
/** Clave estable: mismo nombre y mismos argumentos (sin importar el orden de las claves). */
function keyOf(tool, args) {
    const sorted = Object.keys(args)
        .sort()
        .map((k) => [k, args[k]]);
    return `${tool}:${JSON.stringify(sorted)}`;
}
//# sourceMappingURL=analysis-context.js.map