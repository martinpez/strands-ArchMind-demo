import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import fs from 'fs';

const BACKEND_URL = 'http://localhost:3000';

const server = new Server(
  {
    name: 'archmind-project-scanner',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'scan_project',
      description: 'Escanea un proyecto local y devuelve metadata técnica (lenguajes, frameworks, componentes, manifiestos)',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto a escanear' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'extract_architecture_metadata',
      description: 'Alias de scan_project: consolida metadatos del proyecto en el contrato común',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const projectPath = args?.projectPath as string;

  if (!projectPath || !fs.existsSync(projectPath)) {
    throw new Error('Ruta de proyecto inválida o no existe');
  }

  if (name === 'scan_project' || name === 'extract_architecture_metadata') {
    const res = await fetch(`${BACKEND_URL}/api/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    const data = await res.json();
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  }

  throw new Error(`Herramienta desconocida: ${name}`);
});

const transport = new StdioServerTransport();
server.connect(transport);