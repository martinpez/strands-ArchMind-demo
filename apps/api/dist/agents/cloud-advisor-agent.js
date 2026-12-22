"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CloudAdvisorAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const reasoning_rules_1 = require("./reasoning-rules");
/** Fecha local en formato AAAA-MM-DD (toISOString usa UTC y puede adelantar el día). */
function localDate() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
class CloudAdvisorAgent {
    orchestrator;
    defaultRules;
    constructor(llm, memory, onEvent, defaultRules = []) {
        this.defaultRules = defaultRules;
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Cloud Advisor',
            hooks: [
                new connection_hook_1.SystemPromptHook(this.buildSystemPrompt(defaultRules)),
            ],
            onEvent,
        });
    }
    buildSystemPrompt(activeRules) {
        const projectRulesBlock = activeRules.length > 0
            ? `\n\nREGLAS ACTIVAS DEL PROYECTO (debes respetarlas estrictamente):\n${activeRules.map((r) => `- ${r}`).join('\n')}\nSi una recomendación contradice alguna regla activa, descártala o márcala como incompatibles.`
            : '';
        return (`Eres el Cloud Advisor Agent. Evalúa alternativas de despliegue en AWS basadas en la arquitectura detectada. Alternativas a comparar cuando apliquen: ECS Express Mode, ECS Fargate, Lambda con API Gateway (con Lambda Web Adapter o Mangum si el backend es ASGI) y S3 + CloudFront para frontend estático. Antes de recomendar cualquiera, verifica su estado en la documentación oficial de AWS con fetch_url.\n\n${(0, reasoning_rules_1.rulesBlock)(reasoning_rules_1.CLOUD_ADVISOR_RULES)}${projectRulesBlock}`);
    }
    /** @param consolidated modelo arquitectónico consolidado (inventario + arquitectura) */
    async run(projectPath, context, consolidated, activeRules) {
        const rules = activeRules ?? this.defaultRules;
        const rulesSection = rules.length > 0
            ? `\n\nReglas activas del proyecto que debes respetar:\n${rules.map((r) => `- ${r}`).join('\n')}`
            : '';
        return this.orchestrator.run(`Basado en este modelo arquitectónico consolidado:\n${consolidated}\n\nEvalúa alternativas de despliegue en AWS para el proyecto en ${projectPath}. Compara las alternativas que apliquen (ECS Express Mode, ECS Fargate, Lambda con API Gateway, S3 + CloudFront para frontend estático) y verifica cada una con fetch_url antes de recomendarla. Fecha de consulta: ${localDate()}.${rulesSection}`, projectPath, context);
    }
}
exports.CloudAdvisorAgent = CloudAdvisorAgent;
//# sourceMappingURL=cloud-advisor-agent.js.map