import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMProvider } from './llm-provider';
import { ShortTermMemory } from './memory';
import { SystemPromptHook } from './connection-hook';
import { SharedAnalysisContext } from './analysis-context';
import { ARCHITECTURE_RULES, rulesBlock } from './reasoning-rules';

export class ArchitectureAgent {
  private orchestrator: AgentOrchestrator;

  constructor(llm: LLMProvider, memory?: ShortTermMemory, onEvent?: (event: AgentEvent) => void) {
    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Arquitectura',
      hooks: [
        new SystemPromptHook(
          `Eres el Architecture Agent. Reconstruye la arquitectura del proyecto. Usa analyze_module_structure, identify_architecture_patterns y analyze_dependencies.\n\n${rulesBlock(ARCHITECTURE_RULES)}`
        ),
      ],
      onEvent,
    });
  }

  async run(projectPath: string, context: SharedAnalysisContext, inventory = ''): Promise<string> {
    const brief = inventory ? `\n\nInventario tecnológico (Discovery):\n${inventory}` : '';
    return this.orchestrator.run(
      `Reconstruye la arquitectura del proyecto en ${projectPath}. Identifica módulos, capas, dependencias y patrones arquitectónicos.${brief}`,
      projectPath,
      context
    );
  }
}
