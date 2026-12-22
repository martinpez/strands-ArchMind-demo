import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SystemPromptHook } from './connection-hook';
import { SharedAnalysisContext } from './analysis-context';
import { QUALITY_RULES, rulesBlock } from './reasoning-rules';

export class QualityAgent {
  private orchestrator: AgentOrchestrator;

  constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void) {
    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Calidad',
      hooks: [
        new SystemPromptHook(
          `Eres el Quality Agent. Analiza calidad, riesgos y dependencias circulares. Usa detect_circular_dependencies y calculate_code_metrics.\n\n${rulesBlock(QUALITY_RULES)}`
        ),
      ],
      onEvent,
    });
  }

  async run(projectPath: string, context: SharedAnalysisContext, inventory = ''): Promise<string> {
    const brief = inventory ? `\n\nInventario tecnológico (Discovery):\n${inventory}` : '';
    return this.orchestrator.run(
      `Analiza la calidad del proyecto en ${projectPath}. Detecta dependencias circulares, métricas de código y riesgos estructurales.${brief}`,
      projectPath,
      context
    );
  }
}
