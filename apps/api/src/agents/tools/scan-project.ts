import { Tool } from './types';

export const scanProjectTool: Tool = {
  name: 'scan_project',
  description: 'Escanea un proyecto local y devuelve metadata técnica (lenguajes, frameworks, componentes, manifiestos)',
  inputSchema: {
    type: 'object',
    properties: {
      projectPath: { type: 'string', description: 'Ruta absoluta del proyecto a escanear' },
    },
    required: ['projectPath'],
  },
  execute: async (args: Record<string, unknown>) => {
    const projectPath = args.projectPath as string;
    const res = await fetch('http://localhost:3000/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} al escanear proyecto`);
    return res.json();
  },
};