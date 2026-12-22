import express from 'express';
import fs from 'fs';
import path from 'path';
import { buildHeaders } from '../agents/llm-provider';

const router = express.Router();

interface McpServerInfo {
  name: string;
  description: string;
  transport: string;
  tools: string[];
  connected: boolean;
}

/** Raíz del monorepo: desde dist/routes sube 4 niveles. */
const REPO_ROOT = path.resolve(__dirname, '../../../..');

/**
 * Un servidor MCP está "conectado" si su archivo fuente existe en el repo.
 * El transporte real es STDIO (se lanza bajo demanda desde el agente).
 */
function serverInfo(
  name: string,
  description: string,
  relativeFile: string,
  tools: string[]
): McpServerInfo {
  const file = path.join(REPO_ROOT, relativeFile);
  return {
    name,
    description,
    transport: 'STDIO',
    tools,
    connected: fs.existsSync(file),
  };
}

function getMcpServers(): McpServerInfo[] {
  return [
    serverInfo(
      'project-scanner',
      'Escanea proyectos locales: lenguajes, frameworks, componentes y manifiestos',
      'mcp-servers/project-scanner/server.ts',
      ['scan_project', 'extract_architecture_metadata']
    ),
    serverInfo(
      'code-analysis',
      'Analiza dependencias, ciclos, módulos, patrones y métricas de código',
      'mcp-servers/code-analysis/server.ts',
      [
        'analyze_dependencies',
        'detect_circular_dependencies',
        'analyze_module_structure',
        'identify_architecture_patterns',
        'calculate_code_metrics',
      ]
    ),
    serverInfo(
      'aws-pricing',
      'Compara alternativas de despliegue en AWS con estimación de costos',
      'mcp-servers/aws-pricing/server.ts',
      [
        'search_aws_services',
        'get_service_pricing',
        'estimate_compute_cost',
        'estimate_database_cost',
        'compare_deployment_options',
      ]
    ),
    serverInfo(
      'documentation',
      'Consulta documentación oficial de las tecnologías detectadas',
      'mcp-servers/documentation/server.ts',
      []
    ),
  ];
}

/**
 * GET /api/mcp/status
 * Devuelve los servidores MCP configurados, cuáles están conectados
 * y el estado del modelo LLM local.
 */
router.get('/status', async (_req, res) => {
  const baseUrl = process.env.LLM_BASE_URL ?? 'http://localhost:1234/v1';
  const model = process.env.LLM_MODEL ?? 'qwen3.5-9b-deepseek-v4-flash';

  let llmConnected = false;
  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: buildHeaders(baseUrl, process.env.LLM_API_KEY),
      signal: AbortSignal.timeout(1500),
    });
    llmConnected = response.ok;
  } catch {
    llmConnected = false;
  }

  res.json({
    llm: {
      connected: llmConnected,
      baseUrl,
      model,
    },
    mcpServers: getMcpServers(),
  });
});

export default router;
