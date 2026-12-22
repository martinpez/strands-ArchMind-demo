"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectCircularDependenciesTool = void 0;
exports.detectCircularDependenciesTool = {
    name: 'detect_circular_dependencies',
    description: 'Detecta ciclos en el grafo de dependencias del proyecto',
    inputSchema: {
        type: 'object',
        properties: {
            projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
    },
    execute: async (args) => {
        const projectPath = args.projectPath;
        const res = await fetch('http://localhost:3000/api/detect-circular-dependencies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectPath }),
        });
        if (!res.ok)
            throw new Error(`Error ${res.status} detectando dependencias circulares`);
        return res.json();
    },
};
//# sourceMappingURL=detect-circular-dependencies.js.map