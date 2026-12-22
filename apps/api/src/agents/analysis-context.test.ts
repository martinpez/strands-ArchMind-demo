import { describe, it, expect } from 'vitest';
import { AgentOrchestrator, AgentEvent } from './orchestrator';
import { LLMMessage, LLMProvider } from './llm-provider';
import { SharedAnalysisContext } from './analysis-context';
import { registerTool } from './tools';

let executions = 0;

registerTool({
  name: 'fake_scan',
  description: 'Herramienta de prueba que cuenta sus ejecuciones',
  inputSchema: { type: 'object', required: ['projectPath'], properties: { projectPath: { type: 'string' } } },
  execute: async () => {
    executions++;
    return { languages: ['TypeScript'] };
  },
});

/** Modelo simulado: devuelve sus respuestas en orden. */
function scriptedLLM(responses: string[]): LLMProvider {
  let index = 0;
  return {
    complete: async (_messages: LLMMessage[]) => responses[index++] ?? 'fin',
  };
}

describe('SharedAnalysisContext', () => {
  it('ejecuta una herramienta una vez y el siguiente agente reutiliza el resultado', async () => {
    const context = new SharedAnalysisContext('/proyecto');
    const events: AgentEvent[] = [];
    const call = 'TOOL: fake_scan {"projectPath": "/proyecto"}';

    const discovery = new AgentOrchestrator({
      llm: scriptedLLM([call, 'inventario listo']),
      agentName: 'Discovery',
      onEvent: (e) => events.push(e),
    });
    await discovery.run('Analiza el proyecto', '/proyecto', context);

    const architecture = new AgentOrchestrator({
      llm: scriptedLLM([call, 'arquitectura lista']),
      agentName: 'Arquitectura',
      onEvent: (e) => events.push(e),
    });
    await architecture.run('Reconstruye la arquitectura', '/proyecto', context);

    expect(executions).toBe(1);
    const ends = events.filter((e) => e.type === 'tool_end');
    expect(ends[1].message).toContain('reutilizada');
    expect(ends[1].message).toContain('Discovery');
    expect(context.getLedger().map((l) => l.status)).toEqual(['executed', 'reused']);
  });

  it('no reutiliza un resultado cuando los argumentos son distintos', () => {
    const context = new SharedAnalysisContext('/proyecto');
    context.recordExecuted('fake_scan', { projectPath: '/proyecto' }, { ok: true }, 'Discovery', 5);

    expect(context.has('fake_scan', { projectPath: '/proyecto' })).toBe(true);
    expect(context.has('fake_scan', { projectPath: '/otro' })).toBe(false);
  });

  it('compara argumentos sin importar el orden de sus claves', () => {
    const context = new SharedAnalysisContext('/proyecto');
    context.recordExecuted('fake_scan', { projectPath: '/p', depth: 2 }, {}, 'Discovery', 1);

    expect(context.has('fake_scan', { depth: 2, projectPath: '/p' })).toBe(true);
  });

  it('describe incluye el agente de origen y el resultado para el prompt', () => {
    const context = new SharedAnalysisContext('/proyecto');
    expect(context.describe()).toBe('');

    context.recordExecuted('fake_scan', { projectPath: '/proyecto' }, { languages: ['Java'] }, 'Discovery', 1);
    const block = context.describe();

    expect(block).toContain('fake_scan (obtenido por Discovery)');
    expect(block).toContain('Java');
  });
});
