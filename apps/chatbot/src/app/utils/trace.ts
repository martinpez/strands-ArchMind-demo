import { ChatEvent, ToolActivity } from '../contracts/Chat';

/** Aplica un evento de herramienta a la traza visible (inicio, fin o error). */
export function applyTraceEvent(trace: ToolActivity[], event: ChatEvent): void {
  if (event.type === 'tool_start') {
    trace.push({
      agent: event.agent ?? 'Agente',
      toolName: event.toolName ?? 'tool',
      message: event.message ?? '',
      state: 'running',
    });
    return;
  }

  if (event.type === 'tool_end' || event.type === 'tool_error') {
    const running = [...trace]
      .reverse()
      .find((t) => t.toolName === event.toolName && t.state === 'running');
    if (running) {
      running.state = event.type === 'tool_end' ? 'done' : 'error';
      running.message = event.message ?? running.message;
    }
  }
}
