"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIMITATIONS_TITLE = exports.REPORT_SECTIONS = void 0;
exports.reportStructureInstructions = reportStructureInstructions;
exports.buildLimitationsSection = buildLimitationsSection;
const analyzers_1 = require("../analysis/analyzers");
/**
 * Estructura del informe unificado (E7 · 7.7).
 * Las secciones 1–9 las redacta el modelo. La sección 10 se genera en código
 * a partir de la cobertura real de cada herramienta, para que no dependa del modelo.
 */
exports.REPORT_SECTIONS = [
    '1. Resumen ejecutivo',
    '2. Inventario tecnológico',
    '3. Arquitectura actual',
    '4. Fortalezas',
    '5. Hallazgos y riesgos',
    '6. Arquitecturas alternativas',
    '7. Comparación AWS',
    '8. Recomendación final',
    '9. Plan de acción',
];
exports.LIMITATIONS_TITLE = '10. Limitaciones del análisis';
function reportStructureInstructions() {
    return [
        'Redacta el informe con exactamente estas secciones, en este orden y con estos encabezados (## ):',
        ...exports.REPORT_SECTIONS.map((s) => `## ${s}`),
        'No escribas la sección 10: se añade automáticamente.',
    ].join('\n');
}
/** Sección 10: cobertura por herramienta, limitaciones y herramientas con error. */
function buildLimitationsSection(observations, failures) {
    const lines = [`## ${exports.LIMITATIONS_TITLE}`, ''];
    const seen = new Set();
    const coverageLines = [];
    const limitations = new Set();
    for (const obs of observations) {
        if (seen.has(obs.tool) || !(0, analyzers_1.isEnvelope)(obs.result))
            continue;
        seen.add(obs.tool);
        const { coverage } = obs.result;
        if (coverage.files_discovered > 0) {
            const skipped = Object.entries(coverage.skipped_reasons)
                .map(([reason, count]) => `${count} por ${reason}`)
                .join(', ');
            coverageLines.push(`- **${obs.tool}**: ${coverage.files_analyzed} de ${coverage.files_discovered} archivos analizados` +
                (skipped ? ` (omitidos: ${skipped})` : '') +
                '.');
        }
        for (const limitation of obs.result.limitations)
            limitations.add(limitation);
    }
    if (coverageLines.length > 0) {
        lines.push('**Cobertura por herramienta:**', ...coverageLines, '');
    }
    if (limitations.size > 0) {
        lines.push('**Limitaciones:**', ...[...limitations].map((l) => `- ${l}`), '');
    }
    if (failures.length > 0) {
        lines.push('**Herramientas con error (ver registro técnico):**', ...failures.map((f) => `- ${f.tool} (${f.agent}): ${f.message}`), '');
    }
    if (coverageLines.length === 0 && limitations.size === 0 && failures.length === 0) {
        lines.push('No se registraron limitaciones de cobertura.', '');
    }
    return lines.join('\n');
}
//# sourceMappingURL=report-structure.js.map