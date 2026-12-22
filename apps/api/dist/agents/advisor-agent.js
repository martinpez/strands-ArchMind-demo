"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdvisorAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const memory_1 = require("./memory");
/**
 * Agente conversacional general: responde preguntas de desarrollo,
 * diseño o stack tecnológico, usando herramientas cuando hacen falta
 * (análisis de proyecto local o revisión de una URL).
 */
class AdvisorAgent {
    orchestrator;
    /** @param history turnos previos de la conversación (sin el mensaje actual) */
    constructor(llm, onEvent, history = []) {
        const memory = new memory_1.ShortTermMemory(12);
        for (const turn of history) {
            memory.add(turn);
        }
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Asesor',
            hooks: [
                new connection_hook_1.SystemPromptHook('Eres el Advisor Agent de ArchMind AI. Ayudas a decidir tecnologías, diseño de software y arquitectura. ' +
                    'Si el mensaje contiene una URL, usa fetch_url con esa URL antes de opinar. ' +
                    'Si el mensaje menciona una ruta de proyecto local, usa scan_project con esa ruta. ' +
                    'Da recomendaciones concretas, justificadas y menciona alternativas descartadas. ' +
                    'Responde en español, claro y sin relleno.'),
            ],
            maxIterations: 4,
            onEvent,
        });
    }
    async run(message, context) {
        const lines = [message];
        if (context.url) {
            lines.push(`URL a revisar: ${context.url}\nUsa fetch_url con esa URL antes de responder.`);
        }
        if (context.projectPath) {
            lines.push(`Proyecto local disponible en: ${context.projectPath}`);
        }
        return this.orchestrator.run(lines.join('\n\n'), context.projectPath ?? '');
    }
}
exports.AdvisorAgent = AdvisorAgent;
//# sourceMappingURL=advisor-agent.js.map