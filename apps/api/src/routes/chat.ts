import express from 'express';
import fs from 'fs';
import { AdvisorAgent } from '../agents/advisor-agent';
import { SupervisorAgent } from '../agents/supervisor-agent';
import { LLMMessage, createLLMProvider } from '../agents/llm-provider';
import { ShortTermMemory } from '../agents/memory';
import { AgentEvent } from '../agents/orchestrator';
import { fetchScanMetadata, saveToHistory } from './diagnosis';
import { checkProjectPath } from '../security/project-paths';

const router = express.Router();

const llm = createLLMProvider();

const MAX_HISTORY_TURNS = 10;

/**
 * POST /api/chat/stream
 * Chat con el modelo. Responde vía Server-Sent Events (SSE) para que el frontend
 * vea en vivo qué agente y qué herramientas están activos.
 *
 * Si el mensaje trae una ruta local y pide un análisis, ejecuta el diagnóstico
 * completo (Supervisor) y devuelve el informe. En otro caso responde el Asesor.
 *
 * Body: { message: string, history?: { role, content }[], url?: string, projectPath?: string }
 */
router.post('/chat/stream', async (req, res) => {
  const { message, history, url, projectPath } = req.body ?? {};

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message es requerido' });
  }
  if (url && typeof url === 'string' && !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: 'La URL debe empezar con http:// o https://' });
  }

  const previousTurns = sanitizeHistory(history);

  // Configurar SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // El agente decide por sí mismo si debe revisar una URL: se detecta en el mensaje
  const detectedUrl = typeof url === 'string' && url ? url : extractUrl(message);
  // Ruta local detectada en el mensaje (si el usuario la pega)
  const requestedPath = typeof projectPath === 'string' && projectPath ? projectPath : extractLocalPath(message);
  const pathError = requestedPath ? checkProjectPath(requestedPath) : null;
  const detectedPath = pathError ? undefined : requestedPath;

  try {
    send({ type: 'status', message: 'Analizando tu pregunta...' });
    if (pathError?.status === 403) {
      send({ type: 'status', message: pathError.error });
    }
    if (detectedUrl) {
      send({ type: 'status', message: `URL detectada: ${detectedUrl}` });
    }

    if (detectedPath && wantsDiagnosis(message)) {
      await runDiagnosis(detectedPath, send);
    } else {
      const advisor = new AdvisorAgent(llm, (event) => send(event), previousTurns);
      const answer = await advisor.run(message, {
        url: detectedUrl,
        projectPath: detectedPath,
      });

      send({ type: 'final', content: answer });
    }
  } catch (error: any) {
    send({ type: 'error', message: error.message || 'Error procesando el chat' });
  } finally {
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

/** Acepta solo turnos válidos del historial del cliente y limita su tamaño. */
function sanitizeHistory(history: unknown): LLMMessage[] {
  if (!Array.isArray(history)) return [];

  return history
    .filter((turn): turn is { role: 'user' | 'assistant'; content: string } =>
      !!turn &&
      (turn.role === 'user' || turn.role === 'assistant') &&
      typeof turn.content === 'string' &&
      turn.content.trim().length > 0
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 4000) }));
}

/** Detecta si el usuario pide analizar el proyecto, no solo preguntar algo sobre él. */
function wantsDiagnosis(message: string): boolean {
  return /\b(analiza|analizar|analice|diagnostica|diagnosticar|diagnóstico|diagnostico|revisa|revisar|evalúa|evaluar|informe)\b/i.test(
    message
  );
}

async function runDiagnosis(projectPath: string, send: (data: unknown) => void): Promise<void> {
  const supervisor = new SupervisorAgent(llm, new ShortTermMemory(10), (event: AgentEvent) => send(event));
  const result = await supervisor.run(projectPath);
  const reportId = saveToHistory(projectPath, await fetchScanMetadata(projectPath), result);

  send({ type: 'final', content: result.finalReport, result, reportId });
}

/** Extrae la primera URL http/https del texto. */
function extractUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s)]+/i);
  return match?.[0];
}

/**
 * Busca en el texto la ruta de directorio absoluta más larga que exista en disco.
 * Acepta rutas con espacios (ej. "/home/usuario/JAVA + SpringBoot/app").
 */
function extractLocalPath(text: string): string | undefined {
  let best: string | undefined;

  for (const start of Array.from(text.matchAll(/\//g), (m) => m.index ?? 0)) {
    const tail = text.slice(start);
    for (const end of Array.from(tail.matchAll(/(?=\s|,|;|$)/g), (m) => m.index ?? 0)) {
      const candidate = tail.slice(0, end).replace(/[.:]+$/, '');
      if (candidate.length > 1 && (!best || candidate.length > best.length) && isDirectory(candidate)) {
        best = candidate;
      }
    }
  }

  return best;
}

function isDirectory(candidate: string): boolean {
  try {
    return fs.statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}

export default router;
