/**
 * Reglas de razonamiento por agente (E7 · 7.4).
 * Se centralizan aquí para que todos los agentes compartan el mismo criterio
 * y para poder verificarlas en pruebas.
 */
export declare const DISCOVERY_RULES: string[];
export declare const ARCHITECTURE_RULES: string[];
export declare const QUALITY_RULES: string[];
export declare const CLOUD_ADVISOR_RULES: string[];
export declare const SUPERVISOR_RULES: string[];
/** Une las reglas en un bloque de texto para el prompt del sistema. */
export declare function rulesBlock(rules: string[]): string;
