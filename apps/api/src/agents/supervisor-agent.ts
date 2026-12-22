import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SystemPromptHook } from './connection-hook';
import { DiscoveryAgent } from './discovery-agent';
import { ArchitectureAgent } from './architecture-agent';
import { QualityAgent } from './quality-agent';
import { CloudAdvisorAgent } from './cloud-advisor-agent';
import { SharedAnalysisContext, ToolLedgerEntry } from './analysis-context';
import { ArchitectureFinding, ToolFailure, buildFindings, formatFindingsForPrompt } from '../evidence/findings-engine';
import { SUPERVISOR_RULES, rulesBlock } from './reasoning-rules';
import { buildLimitationsSection, reportStructureInstructions } from './report-structure';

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

const TOTAL_STAGES = 5;

export class SupervisorAgent {
  private discovery: DiscoveryAgent;
  private architecture: ArchitectureAgent;
  private quality: QualityAgent;
  private cloudAdvisor: CloudAdvisorAgent;
  private orchestrator: AgentOrchestrator;
  private onEvent?: (event: AgentEvent) => void;

  constructor(
    llm: LLMProvider,
    memory?: ShortTermMemory,
    onEvent?: (event: AgentEvent) => void,
    defaultRules: string[] = []
  ) {
    this.onEvent = onEvent;
    // Cada agente especialista tiene su propia memoria y reporta sus eventos con su nombre
    this.discovery = new DiscoveryAgent(llm, undefined, onEvent);
    this.architecture = new ArchitectureAgent(llm, undefined, onEvent);
    this.quality = new QualityAgent(llm, undefined, onEvent);
    this.cloudAdvisor = new CloudAdvisorAgent(llm, undefined, onEvent, defaultRules);

    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Supervisor',
      hooks: [
        new SystemPromptHook(
          `Eres el Supervisor Agent. Coordinas a los demás agentes y consolidas el informe arquitectónico final.\n\n${rulesBlock(SUPERVISOR_RULES)}`
        ),
      ],
      onEvent,
    });
  }

  private stage(index: number, label: string): void {
    this.onEvent?.({
      type: 'status',
      agent: 'Supervisor',
      message: `fase ${index}/${TOTAL_STAGES}: ${label}`,
    });
  }

  async run(projectPath: string, activeRules?: string[]): Promise<DiagnosisResult> {
    // Un contexto por análisis: Discovery ejecuta las herramientas y los demás las reutilizan
    const context = new SharedAnalysisContext(projectPath);

    this.stage(1, 'descubrimiento');
    const discovery = await this.discovery.run(projectPath, context);

    this.stage(2, 'arquitectura');
    const architecture = await this.architecture.run(projectPath, context, discovery);

    this.stage(3, 'calidad');
    const quality = await this.quality.run(projectPath, context, discovery);

    this.stage(4, 'cloud advisor');
    const cloudAdvisor = await this.cloudAdvisor.run(
      projectPath,
      context,
      `=== INVENTARIO (Discovery) ===\n${discovery}\n\n=== ARQUITECTURA ===\n${architecture}`,
      activeRules
    );

    const evidence = buildFindings(context.getObservations(), context.getFailures());

    this.stage(5, 'informe final');
    const body = await this.orchestrator.run(
      `Consolida el siguiente diagnóstico arquitectónico en un informe final único.\n\n${reportStructureInstructions()}\n\n=== HALLAZGOS VERIFICADOS ===\n${formatFindingsForPrompt(evidence.findings)}\n\n=== DESCUBRIMIENTO ===\n${discovery}\n\n=== ARQUITECTURA ===\n${architecture}\n\n=== CALIDAD ===\n${quality}\n\n=== CLOUD ADVISOR ===\n${cloudAdvisor}`,
      projectPath
    );
    const finalReport = `${body.trim()}\n\n${buildLimitationsSection(context.getObservations(), context.getFailures())}`;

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
