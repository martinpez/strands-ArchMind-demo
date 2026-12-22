/**
 * Evidence & Findings Engine (E7 · 7.3).
 *
 * Convierte los resultados de las herramientas en hallazgos con estado, severidad,
 * evidencia y confianza. Es determinista: no usa el modelo.
 *
 * Reglas generales:
 * - Un resultado vacío se marca como `insufficient_data`, nunca como ausencia de problemas.
 * - Un hallazgo `insufficient_data` tiene severidad `informational`.
 * - Un error de ejecución de herramienta va a `technicalLog`, nunca a `findings`.
 * - El volumen de código no genera riesgos por sí mismo.
 *
 * Confianza (confidence): qué tan seguro está el motor de que el enunciado es correcto.
 * - 0.9 hecho reportado directamente por una herramienta con resultado.
 * - 0.9 "no determinado": la falta de resultado es en sí un hecho verificable.
 * - 0.5 inferencia sobre un patrón.
 */
export type FindingKind = 'fact' | 'inference';
export type FindingStatus = 'confirmed' | 'potential' | 'insufficient_data';
export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'informational';
export interface FindingEvidence {
    tool: string;
    file?: string;
    details: string;
}
export interface ArchitectureFinding {
    id: string;
    title: string;
    category: string;
    kind: FindingKind;
    status: FindingStatus;
    severity: FindingSeverity;
    description: string;
    evidence: FindingEvidence[];
    /** Lo que sí se sabe con la evidencia disponible */
    known: string[];
    /** Lo que no se sabe todavía */
    unknown: string[];
    impact?: string;
    recommendation?: string;
    confidence: number;
}
export interface ToolObservation {
    tool: string;
    agent: string;
    args: Record<string, unknown>;
    result: unknown;
}
export interface ToolFailure {
    tool: string;
    agent: string;
    args: Record<string, unknown>;
    message: string;
}
export interface EvidenceOutput {
    findings: ArchitectureFinding[];
    technicalLog: ToolFailure[];
}
/** Texto compacto de los hallazgos para que un agente los consolide sin reinterpretarlos. */
export declare function formatFindingsForPrompt(findings: ArchitectureFinding[]): string;
/**
 * Construye hallazgos y registro técnico a partir de las observaciones de un análisis.
 * Se usa la primera observación de cada herramienta.
 */
export declare function buildFindings(observations: ToolObservation[], failures: ToolFailure[]): EvidenceOutput;
