import { Tool } from './types';

export const analyzeModuleStructureTool: Tool = {
  name: 'analyze_module_structure',
  description: 'Analiza la organización de módulos y capas del proyecto',
  inputSchema: {
    type: 'object',
    properties: {
      projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
    },
    required: ['projectPath'],
  },
  execute: async (args: Record<string, unknown>) => {
    const projectPath = args.projectPath as string;
    const res = await fetch('http://localhost:3000/api/analyze-module-structure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} analizando estructura de módulos`);
    return res.json();
  },
};