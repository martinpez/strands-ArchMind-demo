"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchUrlTool = void 0;
const MAX_CHARS = 6000;
/**
 * Descarga el contenido de una URL (http/https) y devuelve texto plano.
 * Útil para revisar documentación, repos o páginas que el usuario comparte.
 */
exports.fetchUrlTool = {
    name: 'fetch_url',
    description: 'Descarga el contenido de una URL http/https y devuelve su texto para analizarlo',
    inputSchema: {
        type: 'object',
        properties: {
            url: { type: 'string', description: 'URL a revisar (debe empezar con http:// o https://)' },
        },
        required: ['url'],
    },
    execute: async (args) => {
        let url = String(args.url ?? '').trim();
        // El modelo a veces omite el protocolo: "strandsagents.com" → "https://strandsagents.com"
        if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(url)) {
            url = `https://${url}`;
        }
        if (/^(file:|\/|[a-zA-Z]:\\)/i.test(url)) {
            throw new Error('Es una ruta local, no una URL. fetch_url solo lee http:// o https://. Para archivos del proyecto usa las herramientas de análisis.');
        }
        if (!/^https?:\/\//i.test(url)) {
            throw new Error('La URL debe empezar con http:// o https://');
        }
        const res = await fetch(url, {
            headers: { 'User-Agent': 'ArchMindAI/1.0 (local analysis)' },
            signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) {
            throw new Error(`La URL respondió con HTTP ${res.status}`);
        }
        const contentType = res.headers.get('content-type') ?? '';
        const raw = await res.text();
        // Si es HTML, quitar etiquetas y scripts para quedarnos con texto legible
        let text = raw;
        if (contentType.includes('html') || raw.trim().startsWith('<')) {
            text = raw
                .replace(/<script[\s\S]*?<\/script>/gi, ' ')
                .replace(/<style[\s\S]*?<\/style>/gi, ' ')
                .replace(/<[^>]+>/g, ' ')
                .replace(/&nbsp;/g, ' ')
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/\s+/g, ' ')
                .trim();
        }
        const truncated = text.length > MAX_CHARS;
        return {
            url,
            contentType,
            length: text.length,
            truncated,
            content: truncated ? text.substring(0, MAX_CHARS) : text,
        };
    },
};
//# sourceMappingURL=fetch-url.js.map