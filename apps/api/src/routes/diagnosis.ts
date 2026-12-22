import express from 'express';
import { SupervisorAgent, DiagnosisResult } from '../agents/supervisor-agent';
import { createLLMProvider } from '../agents/llm-provider';
import { ShortTermMemory } from '../agents/memory';
import { AgentEvent } from '../agents/orchestrator';
import { historyService } from '../services/history.service';
import { checkProjectPath } from '../security/project-paths';

const router = express.Router();

const llm = createLLMProvider();

interface ScanMetadata {
  name?: string;
  languages?: string[];
  frameworks?: string[];
  databases?: string[];
  infrastructure?: string[];
}

export async function fetchScanMetadata(projectPath: string): Promise<ScanMetadata | null> {
  try {
    const scanRes = await fetch('http://localhost:3000/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    return (await scanRes.json()) as ScanMetadata;
  } catch {
    return null;
  }
}

export function saveToHistory(
  projectPath: string,
  metadata: ScanMetadata | null,
  result: DiagnosisResult
): number | undefined {
  if (!metadata) return undefined;
  return historyService.saveAnalysis({
    projectPath,
    projectName: metadata.name ?? '',
    languages: metadata.languages ?? [],
    frameworks: metadata.frameworks ?? [],
    databases: metadata.databases ?? [],
    infrastructure: metadata.infrastructure ?? [],
    diagnosisJson: JSON.stringify(result),
  });
}

router.post('/diagnosis', async (req, res) => {
  const { projectPath } = req.body;

  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }

  try {
    // Memoria nueva por petición: evita contaminar el diagnóstico con ejecuciones previas
    const supervisor = new SupervisorAgent(llm, new ShortTermMemory(10));
    const result = await supervisor.run(projectPath);

    saveToHistory(projectPath, await fetchScanMetadata(projectPath), result);

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error generando diagnóstico' });
  }
});

/**
 * POST /api/diagnosis/stream
 * Ejecuta el diagnóstico completo y emite por SSE cada fase, agente y herramienta.
 * Al terminar envía { type: 'final', result }.
 */
router.post('/diagnosis/stream', async (req, res) => {
  const { projectPath } = req.body ?? {};

  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const supervisor = new SupervisorAgent(
      llm,
      new ShortTermMemory(10),
      (event: AgentEvent) => send(event)
    );
    const result = await supervisor.run(projectPath);

    const reportId = saveToHistory(projectPath, await fetchScanMetadata(projectPath), result);

    send({ type: 'final', result, reportId });
  } catch (error: any) {
    send({ type: 'error', message: error.message || 'Error generando diagnóstico' });
  } finally {
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

export default router;
