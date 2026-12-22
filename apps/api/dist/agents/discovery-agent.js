"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscoveryAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const reasoning_rules_1 = require("./reasoning-rules");
class DiscoveryAgent {
    orchestrator;
    constructor(llm, memory, onEvent) {
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Discovery',
            hooks: [
                new connection_hook_1.SystemPromptHook(`Eres el Discovery Agent. Tu trabajo es descubrir tecnologías y componentes del proyecto. Usa scan_project para obtener metadata.\n\n${(0, reasoning_rules_1.rulesBlock)(reasoning_rules_1.DISCOVERY_RULES)}`),
            ],
            onEvent,
        });
    }
    async run(projectPath, context) {
        return this.orchestrator.run(`Analiza el proyecto en ${projectPath}. Identifica lenguajes, frameworks, bases de datos, infraestructura y componentes.`, projectPath, context);
    }
}
exports.DiscoveryAgent = DiscoveryAgent;
//# sourceMappingURL=discovery-agent.js.map