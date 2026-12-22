"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.identifyArchitecturePatternsTool = void 0;
exports.identifyArchitecturePatternsTool = {
    name: 'identify_architecture_patterns',
    description: 'Identifica patrones arquitectónicos (capas, monolito modular, microservicios, hexagonal)',
    inputSchema: {
        type: 'object',
        properties: {
            projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
    },
    execute: async (args) => {
        const projectPath = args.projectPath;
        const res = await fetch('http://localhost:3000/api/identify-architecture-patterns', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectPath }),
        });
        if (!res.ok)
            throw new Error(`Error ${res.status} identificando patrones`);
        return res.json();
    },
};
//# sourceMappingURL=identify-architecture-patterns.js.map