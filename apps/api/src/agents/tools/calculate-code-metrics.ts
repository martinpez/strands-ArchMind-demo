import { Tool } from './types';

export const calculateCodeMetricsTool: Tool = {
  name: 'calculate_code_metrics',
  description: 'Calcula métricas de código (archivos, líneas, tamaño)',
  inputSchema: {
    type: 'object',
    properties: {
      projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
    },
    required: ['projectPath'],
  },
  execute: async (args: Record<string, unknown>) => {
    const projectPath = args.projectPath as string;
    const res = await fetch('http://localhost:3000/api/calculate-code-metrics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectPath }),
    });
    if (!res.ok) throw new Error(`Error ${res.status} calculando métricas`);
    return res.json();
  },
};