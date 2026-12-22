"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupervisorAgent = void 0;
const orchestrator_1 = require("./orchestrator");
const connection_hook_1 = require("./connection-hook");
const discovery_agent_1 = require("./discovery-agent");
const architecture_agent_1 = require("./architecture-agent");
const quality_agent_1 = require("./quality-agent");
const cloud_advisor_agent_1 = require("./cloud-advisor-agent");
const analysis_context_1 = require("./analysis-context");
const findings_engine_1 = require("../evidence/findings-engine");
const reasoning_rules_1 = require("./reasoning-rules");
const report_structure_1 = require("./report-structure");
const TOTAL_STAGES = 5;
class SupervisorAgent {
    discovery;
    architecture;
    quality;
    cloudAdvisor;
    orchestrator;
    onEvent;
    constructor(llm, memory, onEvent, defaultRules = []) {
        this.onEvent = onEvent;
        // Cada agente especialista tiene su propia memoria y reporta sus eventos con su nombre
        this.discovery = new discovery_agent_1.DiscoveryAgent(llm, undefined, onEvent);
        this.architecture = new architecture_agent_1.ArchitectureAgent(llm, undefined, onEvent);
        this.quality = new quality_agent_1.QualityAgent(llm, undefined, onEvent);
        this.cloudAdvisor = new cloud_advisor_agent_1.CloudAdvisorAgent(llm, undefined, onEvent, defaultRules);
        this.orchestrator = new orchestrator_1.AgentOrchestrator({
            llm,
            memory,
            agentName: 'Supervisor',
            hooks: [
                new connection_hook_1.SystemPromptHook(`Eres el Supervisor Agent. Coordinas a los demás agentes y consolidas el informe arquitectónico final.\n\n${(0, reasoning_rules_1.rulesBlock)(reasoning_rules_1.SUPERVISOR_RULES)}`),
            ],
            onEvent,
        });
    }
    stage(index, label) {
        this.onEvent?.({
            type: 'status',
            agent: 'Supervisor',
            message: `fase ${index}/${TOTAL_STAGES}: ${label}`,
        });
    }
    async run(projectPath, activeRules) {
        // Un contexto por análisis: Discovery ejecuta las herramientas y los demás las reutilizan
        const context = new analysis_context_1.SharedAnalysisContext(projectPath);
        this.stage(1, 'descubrimiento');
        const discovery = await this.discovery.run(projectPath, context);
        this.stage(2, 'arquitectura');
        const architecture = await this.architecture.run(projectPath, context, discovery);
        this.stage(3, 'calidad');
        const quality = await this.quality.run(projectPath, context, discovery);
        this.stage(4, 'cloud advisor');
        const cloudAdvisor = await this.cloudAdvisor.run(projectPath, context, `=== INVENTARIO (Discovery) ===\n${discovery}\n\n=== ARQUITECTURA ===\n${architecture}`, activeRules);
        const evidence = (0, findings_engine_1.buildFindings)(context.getObservations(), context.getFailures());
        this.stage(5, 'informe final');
        const body = await this.orchestrator.run(`Consolida el siguiente diagnóstico arquitectónico en un informe final único.\n\n${(0, report_structure_1.reportStructureInstructions)()}\n\n=== HALLAZGOS VERIFICADOS ===\n${(0, findings_engine_1.formatFindingsForPrompt)(evidence.findings)}\n\n=== DESCUBRIMIENTO ===\n${discovery}\n\n=== ARQUITECTURA ===\n${architecture}\n\n=== CALIDAD ===\n${quality}\n\n=== CLOUD ADVISOR ===\n${cloudAdvisor}`, projectPath);
        const finalReport = `${body.trim()}\n\n${(0, report_structure_1.buildLimitationsSection)(context.getObservations(), context.getFailures())}`;
        return {
            discovery,
            architecture,
            quality,
            cloudAdvisor,
            finalReport,
            toolLedger: context.getLedger(),
            findings: evidence.findings,
            technicalLog: evidence.technicalLog,
        };
    }
}
exports.SupervisorAgent = SupervisorAgent;
//# sourceMappingURL=supervisor-agent.js.map