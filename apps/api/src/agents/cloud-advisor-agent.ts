import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SystemPromptHook } from './connection-hook';
import { SharedAnalysisContext } from './analysis-context';
import { CLOUD_ADVISOR_RULES, rulesBlock } from './reasoning-rules';

/** Fecha local en formato AAAA-MM-DD (toISOString usa UTC y puede adelantar el día). */
function localDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export class CloudAdvisorAgent {
  private orchestrator: AgentOrchestrator;
  private defaultRules: string[];

  constructor(
    llm: LLMProvider,
    memory?: ShortTermMemory,
    onEvent?: (event: AgentEvent) => void,
    defaultRules: string[] = []
  ) {
    this.defaultRules = defaultRules;
    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Cloud Advisor',
      hooks: [
        new SystemPromptHook(
          this.buildSystemPrompt(defaultRules)
        ),
      ],
      onEvent,
    });
  }

  private buildSystemPrompt(activeRules: string[]): string {
    const projectRulesBlock = activeRules.length > 0
      ? `\n\nREGLAS ACTIVAS DEL PROYECTO (debes respetarlas estrictamente):\n${activeRules.map((r) => `- ${r}`).join('\n')}\nSi una recomendación contradice alguna regla activa, descártala o márcala como incompatibles.`
      : '';

    return (
      `Eres el Cloud Advisor Agent. Evalúa alternativas de despliegue en AWS basadas en la arquitectura detectada. Alternativas a comparar cuando apliquen: ECS Express Mode, ECS Fargate, Lambda con API Gateway (con Lambda Web Adapter o Mangum si el backend es ASGI) y S3 + CloudFront para frontend estático. Antes de recomendar cualquiera, verifica su estado en la documentación oficial de AWS con fetch_url.\n\n${rulesBlock(CLOUD_ADVISOR_RULES)}${projectRulesBlock}`
    );
  }

  /** @param consolidated modelo arquitectónico consolidado (inventario + arquitectura) */
  async run(projectPath: string, context: SharedAnalysisContext, consolidated: string, activeRules?: string[]): Promise<string> {
    const rules = activeRules ?? this.defaultRules;
    const rulesSection = rules.length > 0
      ? `\n\nReglas activas del proyecto que debes respetar:\n${rules.map((r) => `- ${r}`).join('\n')}`
      : '';

    return this.orchestrator.run(
      `Basado en este modelo arquitectónico consolidado:\n${consolidated}\n\nEvalúa alternativas de despliegue en AWS para el proyecto en ${projectPath}. Compara las alternativas que apliquen (ECS Express Mode, ECS Fargate, Lambda con API Gateway, S3 + CloudFront para frontend estático) y verifica cada una con fetch_url antes de recomendarla. Fecha de consulta: ${localDate()}.${rulesSection}`,
      projectPath,
      context
    );
  }
}
