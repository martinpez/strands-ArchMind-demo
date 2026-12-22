"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const history_service_1 = require("../services/history.service");
const router = express_1.default.Router();
/**
 * GET /api/history — Obtiene todos los análisis previos
 */
router.get('/history', (_req, res) => {
    try {
        const analyses = history_service_1.historyService.getAllAnalyses();
        res.json(analyses);
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error obteniendo historial' });
    }
});
/**
 * GET /api/history/:id — Obtiene un análisis por ID
 */
router.get('/history/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    try {
        const analyses = history_service_1.historyService.getAnalysisById(id);
        if (analyses.length === 0) {
            return res.status(404).json({ error: 'Análisis no encontrado' });
        }
        res.json(analyses[0]);
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error obteniendo análisis' });
    }
});
/**
 * POST /api/history/save — Guarda un análisis en el historial
 */
router.post('/history/save', (req, res) => {
    const { projectPath, projectName, languages, frameworks, databases, infrastructure, diagnosisJson, } = req.body;
    if (!projectPath) {
        return res.status(400).json({ error: 'projectPath es requerido' });
    }
    try {
        const id = history_service_1.historyService.saveAnalysis({
            projectPath,
            projectName: projectName ?? '',
            languages: Array.isArray(languages) ? languages : [],
            frameworks: Array.isArray(frameworks) ? frameworks : [],
            databases: Array.isArray(databases) ? databases : [],
            infrastructure: Array.isArray(infrastructure) ? infrastructure : [],
            diagnosisJson: typeof diagnosisJson === 'string' ? diagnosisJson : JSON.stringify(diagnosisJson),
        });
        res.json({ id, message: 'Análisis guardado en el historial' });
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error guardando análisis' });
    }
});
/**
 * GET /api/export/markdown/:id — Exporta un análisis como markdown
 */
router.get('/export/markdown/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }
    try {
        const analyses = history_service_1.historyService.getAnalysisById(id);
        if (analyses.length === 0) {
            return res.status(404).json({ error: 'Análisis no encontrado' });
        }
        const analysis = analyses[0];
        const diagnosis = JSON.parse(analysis.diagnosisJson);
        const markdown = generateMarkdown(analysis, diagnosis);
        res.setHeader('Content-Type', 'text/markdown');
        res.setHeader('Content-Disposition', `attachment; filename="archmind-analysis-${id}.md"`);
        res.send(markdown);
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error exportando informe' });
    }
});
/**
 * Parsea un campo que puede ser array, string JSON, o null/undefined.
 */
function safeParseArray(value) {
    if (Array.isArray(value))
        return value;
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        }
        catch {
            return [];
        }
    }
    return [];
}
/**
 * Genera un informe en markdown con el diagnóstico completo.
 */
function generateMarkdown(analysis, diagnosis) {
    const date = new Date(analysis.createdAt).toLocaleDateString('es-ES');
    // Parsear campos JSON almacenados como string en SQLite
    const languages = safeParseArray(analysis.languages);
    const frameworks = safeParseArray(analysis.frameworks);
    const databases = safeParseArray(analysis.databases);
    const infrastructure = safeParseArray(analysis.infrastructure);
    let md = `# 🧠 ArchMind AI — Informe Arquitectónico\n\n`;
    md += `**Proyecto:** ${analysis.projectPath}\n`;
    md += `**Fecha:** ${date}\n`;
    md += `**ID de análisis:** ${analysis.id}\n\n`;
    // Informe unificado: el mismo que se muestra en el chat (E7 · 7.7)
    md += `${diagnosis.finalReport || 'Sin datos'}\n\n`;
    // Registro interno de cada agente, sin repetir el contenido del informe
    md += `<details>\n<summary>Registro interno de agentes</summary>\n\n`;
    md += `### Tecnologías detectadas\n\n`;
    md += `| Categoría | Valores |\n`;
    md += `|-----------|---------|\n`;
    md += `| Lenguajes | ${languages.join(', ') || 'No detectados'} |\n`;
    md += `| Frameworks | ${frameworks.join(', ') || 'No detectados'} |\n`;
    md += `| Bases de datos | ${databases.join(', ') || 'No detectadas'} |\n`;
    md += `| Infraestructura | ${infrastructure.join(', ') || 'No detectada'} |\n\n`;
    md += `### Descubrimiento\n\n${diagnosis.discovery || 'Sin datos'}\n\n`;
    md += `### Arquitectura\n\n${diagnosis.architecture || 'Sin datos'}\n\n`;
    md += `### Calidad\n\n${diagnosis.quality || 'Sin datos'}\n\n`;
    md += `### Cloud Advisor\n\n${diagnosis.cloudAdvisor || 'Sin datos'}\n\n`;
    md += `</details>\n\n`;
    // Pie de página
    md += `---\n\n`;
    md += `*Informe generado por ArchMind AI — Análisis local, código nunca subido a AWS*\n`;
    return md;
}
exports.default = router;
//# sourceMappingURL=history.js.map