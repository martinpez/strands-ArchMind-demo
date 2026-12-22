"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchScanMetadata = fetchScanMetadata;
exports.saveToHistory = saveToHistory;
const express_1 = __importDefault(require("express"));
const supervisor_agent_1 = require("../agents/supervisor-agent");
const llm_provider_1 = require("../agents/llm-provider");
const memory_1 = require("../agents/memory");
const history_service_1 = require("../services/history.service");
const project_paths_1 = require("../security/project-paths");
const router = express_1.default.Router();
const llm = (0, llm_provider_1.createLLMProvider)();
async function fetchScanMetadata(projectPath) {
    try {
        const scanRes = await fetch('http://localhost:3000/api/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectPath }),
        });
        return (await scanRes.json());
    }
    catch {
        return null;
    }
}
function saveToHistory(projectPath, metadata, result) {
    if (!metadata)
        return undefined;
    return history_service_1.historyService.saveAnalysis({
        projectPath,
        projectName: metadata.name ?? '',
        languages: metadata.languages ?? [],
        frameworks: metadata.frameworks ?? [],
        databases: metadata.databases ?? [],
        infrastructure: metadata.infrastructure ?? [],
        diagnosisJson: JSON.stringify(result),
    });
}
router.post('/diagnosis', async (req, res) => {
    const { projectPath } = req.body;
    const pathError = (0, project_paths_1.checkProjectPath)(projectPath);
    if (pathError) {
        return res.status(pathError.status).json({ error: pathError.error });
    }
    try {
        // Memoria nueva por petición: evita contaminar el diagnóstico con ejecuciones previas
        const supervisor = new supervisor_agent_1.SupervisorAgent(llm, new memory_1.ShortTermMemory(10));
        const result = await supervisor.run(projectPath);
        saveToHistory(projectPath, await fetchScanMetadata(projectPath), result);
        res.json(result);
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error generando diagnóstico' });
    }
});
/**
 * POST /api/diagnosis/stream
 * Ejecuta el diagnóstico completo y emite por SSE cada fase, agente y herramienta.
 * Al terminar envía { type: 'final', result }.
 */
router.post('/diagnosis/stream', async (req, res) => {
    const { projectPath } = req.body ?? {};
    const pathError = (0, project_paths_1.checkProjectPath)(projectPath);
    if (pathError) {
        return res.status(pathError.status).json({ error: pathError.error });
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    const send = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    try {
        const supervisor = new supervisor_agent_1.SupervisorAgent(llm, new memory_1.ShortTermMemory(10), (event) => send(event));
        const result = await supervisor.run(projectPath);
        const reportId = saveToHistory(projectPath, await fetchScanMetadata(projectPath), result);
        send({ type: 'final', result, reportId });
    }
    catch (error) {
        send({ type: 'error', message: error.message || 'Error generando diagnóstico' });
    }
    finally {
        res.write('data: [DONE]\n\n');
        res.end();
    }
});
exports.default = router;
//# sourceMappingURL=diagnosis.js.map