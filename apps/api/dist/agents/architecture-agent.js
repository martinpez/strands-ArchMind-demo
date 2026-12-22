"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ArchitectureAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const reasoning_rules_1 = require("./reasoning-rules");
class ArchitectureAgent {
    orchestrator;
    constructor(llm, memory, onEvent) {
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Arquitectura',
            hooks: [
                new connection_hook_1.SystemPromptHook(`Eres el Architecture Agent. Reconstruye la arquitectura del proyecto. Usa analyze_module_structure, identify_architecture_patterns y analyze_dependencies.\n\n${(0, reasoning_rules_1.rulesBlock)(reasoning_rules_1.ARCHITECTURE_RULES)}`),
            ],
            onEvent,
        });
    }
    async run(projectPath, context, inventory = '') {
        const brief = inventory ? `\n\nInventario tecnológico (Discovery):\n${inventory}` : '';
        return this.orchestrator.run(`Reconstruye la arquitectura del proyecto en ${projectPath}. Identifica módulos, capas, dependencias y patrones arquitectónicos.${brief}`, projectPath, context);
    }
}
exports.ArchitectureAgent = ArchitectureAgent;
//# sourceMappingURL=architecture-agent.js.map