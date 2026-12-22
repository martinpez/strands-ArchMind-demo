import { Tool } from './types';

export const identifyArchitecturePatternsTool: Tool = {
  name: 'identify_architecture_patterns',
  description: 'Identifica patrones arquitectónicos (capas, monolito modular, microservicios, hexagonal)',
  inputSchema: {
    type: 'object',
    properties: {
      projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
    },
    required: ['projectPath'],
  },
  execute: async (args: Record<string, unknown>) => {
    const projectPath = args.projectPath as string;
    const res = await fetch('http://localhost:3000/api/identify-architecture-patterns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} identificando patrones`);
    return res.json();
  },
};