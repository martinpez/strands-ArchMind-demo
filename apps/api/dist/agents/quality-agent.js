"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QualityAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const reasoning_rules_1 = require("./reasoning-rules");
class QualityAgent {
    orchestrator;
    constructor(llm, memory, onEvent) {
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Calidad',
            hooks: [
                new connection_hook_1.SystemPromptHook(`Eres el Quality Agent. Analiza calidad, riesgos y dependencias circulares. Usa detect_circular_dependencies y calculate_code_metrics.\n\n${(0, reasoning_rules_1.rulesBlock)(reasoning_rules_1.QUALITY_RULES)}`),
            ],
            onEvent,
        });
    }
    async run(projectPath, context, inventory = '') {
        const brief = inventory ? `\n\nInventario tecnológico (Discovery):\n${inventory}` : '';
        return this.orchestrator.run(`Analiza la calidad del proyecto en ${projectPath}. Detecta dependencias circulares, métricas de código y riesgos estructurales.${brief}`, projectPath, context);
    }
}
exports.QualityAgent = QualityAgent;
//# sourceMappingURL=quality-agent.js.map