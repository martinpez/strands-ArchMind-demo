import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMMessage, LLMProvider } from './llm-provider';
import { SystemPromptHook } from './connection-hook';
import { ShortTermMemory } from './memory';

export interface AdvisorContext {
  projectPath?: string;
  url?: string;
}

/**
 * Agente conversacional general: responde preguntas de desarrollo,
 * diseño o stack tecnológico, usando herramientas cuando hacen falta
 * (análisis de proyecto local o revisión de una URL).
 */
export class AdvisorAgent {
  private orchestrator: AgentOrchestrator;

  /** @param history turnos previos de la conversación (sin el mensaje actual) */
  constructor(llm: LLMProvider, onEvent?: (event: AgentEvent) => void, history: LLMMessage[] = []) {
    const memory = new ShortTermMemory(12);
    for (const turn of history) {
      memory.add(turn);
    }

    this.orchestrator = new AgentOrchestrator({
      llm,
      memory,
      agentName: 'Asesor',
      hooks: [
        new SystemPromptHook(
          'Eres el Advisor Agent de ArchMind AI. Ayudas a decidir tecnologías, diseño de software y arquitectura. ' +
          'Si el mensaje contiene una URL, usa fetch_url con esa URL antes de opinar. ' +
          'Si el mensaje menciona una ruta de proyecto local, usa scan_project con esa ruta. ' +
          'Da recomendaciones concretas, justificadas y menciona alternativas descartadas. ' +
          'Responde en español, claro y sin relleno.'
        ),
      ],
      maxIterations: 4,
      onEvent,
    });
  }

  async run(message: string, context: AdvisorContext): Promise<string> {
    const lines: string[] = [message];

    if (context.url) {
      lines.push(`URL a revisar: ${context.url}\nUsa fetch_url con esa URL antes de responder.`);
    }
    if (context.projectPath) {
      lines.push(`Proyecto local disponible en: ${context.projectPath}`);
    }

    return this.orchestrator.run(lines.join('\n\n'), context.projectPath ?? '');
  }
}
