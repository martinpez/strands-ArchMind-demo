"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const fs_1 = __importDefault(require("fs"));
const advisor_agent_1 = require("../agents/advisor-agent");
const supervisor_agent_1 = require("../agents/supervisor-agent");
const llm_provider_1 = require("../agents/llm-provider");
const memory_1 = require("../agents/memory");
const diagnosis_1 = require("./diagnosis");
const project_paths_1 = require("../security/project-paths");
const memory_service_1 = require("../services/memory.service");
const router = express_1.default.Router();
const llm = (0, llm_provider_1.createLLMProvider)();
const MAX_HISTORY_TURNS = 10;
/**
 * POST /api/chat/stream
 * Chat con el modelo. Responde vía Server-Sent Events (SSE) para que el frontend
 * vea en vivo qué agente y qué herramientas están activos.
 *
 * Si el mensaje trae una ruta local y pide un análisis, ejecuta el diagnóstico
 * completo (Supervisor) y devuelve el informe. En otro caso responde el Asesor.
 *
 * Body: { message: string, history?: { role, content }[], url?: string, projectPath?: string }
 */
router.post('/chat/stream', async (req, res) => {
    const { message, history, url, projectPath } = req.body ?? {};
    if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'message es requerido' });
    }
    if (url && typeof url === 'string' && !/^https?:\/\//i.test(url)) {
        return res.status(400).json({ error: 'La URL debe empezar con http:// o https://' });
    }
    const previousTurns = sanitizeHistory(history);
    // Configurar SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    const send = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    // El agente decide por sí mismo si debe revisar una URL: se detecta en el mensaje
    const detectedUrl = typeof url === 'string' && url ? url : extractUrl(message);
    // Ruta local detectada en el mensaje (si el usuario la pega)
    const requestedPath = typeof projectPath === 'string' && projectPath ? projectPath : extractLocalPath(message);
    const pathError = requestedPath ? (0, project_paths_1.checkProjectPath)(requestedPath) : null;
    const detectedPath = pathError ? undefined : requestedPath;
    try {
        send({ type: 'status', message: 'Analizando tu pregunta...' });
        if (pathError?.status === 403) {
            send({ type: 'status', message: pathError.error });
        }
        if (detectedUrl) {
            send({ type: 'status', message: `URL detectada: ${detectedUrl}` });
        }
        // Detectar consultas de memoria antes de pasar al LLM (E8 · 8.7)
        const memoryAnswer = handleMemoryQuery(message);
        if (memoryAnswer) {
            send({ type: 'final', content: memoryAnswer });
            return;
        }
        // Recuperar reglas activas del proyecto (E8 · 8.4)
        let activeRules = [];
        let projectName;
        if (detectedPath) {
            const project = memory_service_1.memoryService.getProjectByPath(detectedPath);
            if (project) {
                projectName = project.displayName || project.name;
                activeRules = memory_service_1.memoryService.getActiveRules(project.id).map((r) => r.text);
            }
        }
        if (detectedPath && wantsDiagnosis(message)) {
            await runDiagnosis(detectedPath, send, activeRules);
        }
        else {
            const advisor = new advisor_agent_1.AdvisorAgent(llm, (event) => send(event), previousTurns);
            const answer = await advisor.run(message, {
                url: detectedUrl,
                projectPath: detectedPath,
                activeRules,
            });
            send({ type: 'final', content: answer });
        }
        // Detectar y ofrecer guardar una regla declarada por el usuario (E8 · 8.4)
        const declaredRule = detectDeclaredRule(message, projectName);
        if (declaredRule) {
            send({
                type: 'status',
                message: `Regla detectada: "${declaredRule.text}" para el proyecto "${declaredRule.projectName}". Guárdala con POST /api/projects/:id/rules si quieres que se aplique en futuras consultas.`,
            });
        }
    }
    catch (error) {
        send({ type: 'error', message: error.message || 'Error procesando el chat' });
    }
    finally {
        res.write('data: [DONE]\n\n');
        res.end();
    }
});
/** Acepta solo turnos válidos del historial del cliente y limita su tamaño. */
function sanitizeHistory(history) {
    if (!Array.isArray(history))
        return [];
    return history
        .filter((turn) => !!turn &&
        (turn.role === 'user' || turn.role === 'assistant') &&
        typeof turn.content === 'string' &&
        turn.content.trim().length > 0)
        .slice(-MAX_HISTORY_TURNS)
        .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 4000) }));
}
/** Detecta si el usuario pide analizar el proyecto, no solo preguntar algo sobre él. */
function wantsDiagnosis(message) {
    return /\b(analiza|analizar|analice|diagnostica|diagnosticar|diagnóstico|diagnostico|revisa|revisar|evalúa|evaluar|informe)\b/i.test(message);
}
async function runDiagnosis(projectPath, send, activeRules) {
    const supervisor = new supervisor_agent_1.SupervisorAgent(llm, new memory_1.ShortTermMemory(10), (event) => send(event), activeRules);
    const result = await supervisor.run(projectPath, activeRules);
    const reportId = (0, diagnosis_1.saveToHistory)(projectPath, await (0, diagnosis_1.fetchScanMetadata)(projectPath), result);
    send({ type: 'final', content: result.finalReport, result, reportId });
}
/**
 * Responde directamente a consultas de memoria sin pasar por el LLM (E8 · 8.7).
 * Devuelve null si el mensaje no es una consulta de memoria.
 */
function handleMemoryQuery(message) {
    const lower = message.toLowerCase();
    const projects = memory_service_1.memoryService.getAllProjects();
    // ¿Qué proyectos recordas de una fecha?
    const dateMatch = message.match(/(\d{4}-\d{2}-\d{2})/);
    if ((lower.includes('recordas') || lower.includes('recuerdas') || lower.includes('proyectos')) && dateMatch) {
        const projs = memory_service_1.memoryService.getProjectsByDate(dateMatch[1]);
        if (projs.length === 0) {
            return `No tengo registros de proyectos analizados el ${dateMatch[1]}.`;
        }
        return `Proyectos con actividad el ${dateMatch[1]}:\n` + projs.map((p) => `- ${p.displayName || p.name} (${p.path})`).join('\n');
    }
    // ¿Qué no podía usar / qué está prohibido en un proyecto? (reglas activas)
    if ((lower.includes('no podía usar') || lower.includes('no puedo usar') || lower.includes('prohibido') || lower.includes('no usar')) && lower.includes('proyecto')) {
        const matched = projects.filter((p) => lower.includes((p.displayName || p.name).toLowerCase()));
        if (matched.length === 0) {
            return 'No encontré un proyecto que coincida con tu consulta. Dime el nombre del proyecto.';
        }
        const rules = memory_service_1.memoryService.getActiveRules(matched[0].id);
        if (rules.length === 0) {
            return `No hay reglas activas registradas para el proyecto "${matched[0].displayName || matched[0].name}".`;
        }
        return `Reglas activas para "${matched[0].displayName || matched[0].name}":\n` + rules.map((r) => `- ${r.text}`).join('\n');
    }
    // ¿Qué recomendaste para un proyecto?
    if ((lower.includes('recomendaste') || lower.includes('recomendación') || lower.includes('recomendaciones')) && lower.includes('proyecto')) {
        const matched = projects.filter((p) => lower.includes((p.displayName || p.name).toLowerCase()));
        if (matched.length === 0) {
            return 'No encontré un proyecto que coincida con tu consulta. Dime el nombre del proyecto.';
        }
        const recommendations = memory_service_1.memoryService.getRecommendations(matched[0].id);
        if (recommendations.length === 0) {
            return `No hay recomendaciones previas registradas para el proyecto "${matched[0].displayName || matched[0].name}".`;
        }
        return `Recomendaciones previas para "${matched[0].displayName || matched[0].name}":\n` + recommendations.map((r) => `- ${r.recommendationText}`).join('\n');
    }
    return null;
}
/**
 * Detecta si el usuario está declarando una regla para un proyecto (E8 · 8.4).
 * Ejemplos: "no usar EC2", "no recomendar S3 para X", "prohibido Lambda".
 * Devuelve null si no hay una regla clara.
 */
function detectDeclaredRule(message, projectName) {
    const lower = message.toLowerCase();
    const rulePatterns = [
        /no (usar|recomendar|contratar|contratar servicios de|adoptar)\s+([a-z0-9\s\+\-\.]+)/i,
        /no\s+([a-z0-9\s\+\-\.]+)\s+para\s+([a-z0-9\s\+\-\.]+)/i,
        /prohibido\s+([a-z0-9\s\+\-\.]+)/i,
    ];
    for (const pattern of rulePatterns) {
        const match = message.match(pattern);
        if (match) {
            const service = match[match.length - 1].trim();
            const targetProject = projectName || 'proyecto actual';
            return { text: `No usar ${service}`, projectName: targetProject };
        }
    }
    return null;
}
/** Extrae la primera URL http/https del texto. */
function extractUrl(text) {
    const match = text.match(/https?:\/\/[^\s)]+/i);
    return match?.[0];
}
/**
 * Busca en el texto la ruta de directorio absoluta más larga que exista en disco.
 * Acepta rutas con espacios (ej. "/home/usuario/JAVA + SpringBoot/app").
 */
function extractLocalPath(text) {
    let best;
    for (const start of Array.from(text.matchAll(/\//g), (m) => m.index ?? 0)) {
        const tail = text.slice(start);
        for (const end of Array.from(tail.matchAll(/(?=\s|,|;|$)/g), (m) => m.index ?? 0)) {
            const candidate = tail.slice(0, end).replace(/[.:]+$/, '');
            if (candidate.length > 1 && (!best || candidate.length > best.length) && isDirectory(candidate)) {
                best = candidate;
            }
        }
    }
    return best;
}
function isDirectory(candidate) {
    try {
        return fs_1.default.statSync(candidate).isDirectory();
    }
    catch {
        return false;
    }
}
exports.default = router;
//# sourceMappingURL=chat.js.map