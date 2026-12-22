import { ToolFailure, ToolObservation } from '../evidence/findings-engine';
/**
 * Estructura del informe unificado (E7 · 7.7).
 * Las secciones 1–9 las redacta el modelo. La sección 10 se genera en código
 * a partir de la cobertura real de cada herramienta, para que no dependa del modelo.
 */
export declare const REPORT_SECTIONS: string[];
export declare const LIMITATIONS_TITLE = "10. Limitaciones del an\u00E1lisis";
export declare function reportStructureInstructions(): string;
/** Sección 10: cobertura por herramienta, limitaciones y herramientas con error. */
export declare function buildLimitationsSection(observations: ToolObservation[], failures: ToolFailure[]): string;
