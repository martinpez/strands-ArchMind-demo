import { Tool } from './types';

export const analyzeDependenciesTool: Tool = {
  name: 'analyze_dependencies',
  description: 'Analiza dependencias entre archivos del proyecto',
  inputSchema: {
    type: 'object',
    properties: {
      projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
    },
    required: ['projectPath'],
  },
  execute: async (args: Record<string, unknown>) => {
    const projectPath = args.projectPath as string;
    const res = await fetch('http://localhost:3000/api/analyze-dependencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} analizando dependencias`);
    return res.json();
  },
};