import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SystemPromptHook } from './connection-hook';
import { SharedAnalysisContext } from './analysis-context';
import { DISCOVERY_RULES, rulesBlock } from './reasoning-rules';

export class DiscoveryAgent {
  private orchestrator: AgentOrchestrator;

  constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void) {
    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Discovery',
      hooks: [
        new SystemPromptHook(
          `Eres el Discovery Agent. Tu trabajo es descubrir tecnologías y componentes del proyecto. Usa scan_project para obtener metadata.\n\n${rulesBlock(DISCOVERY_RULES)}`
        ),
      ],
      onEvent,
    });
  }

  async run(projectPath: string, context: SharedAnalysisContext): Promise<string> {
    return this.orchestrator.run(
      `Analiza el proyecto en ${projectPath}. Identifica lenguajes, frameworks, bases de datos, infraestructura y componentes.`,
      projectPath,
      context
    );
  }
}
