"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateCodeMetricsTool = void 0;
exports.calculateCodeMetricsTool = {
    name: 'calculate_code_metrics',
    description: 'Calcula métricas de código (archivos, líneas, tamaño)',
    inputSchema: {
        type: 'object',
        properties: {
            projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
    },
    execute: async (args) => {
        const projectPath = args.projectPath;
        const res = await fetch('http://localhost:3000/api/calculate-code-metrics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectPath }),
        });
        if (!res.ok)
            throw new Error(`Error ${res.status} calculando métricas`);
        return res.json();
    },
};
//# sourceMappingURL=calculate-code-metrics.js.map