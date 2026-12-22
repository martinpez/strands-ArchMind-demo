/**
 * Analizadores de código con cobertura explícita (E7 · 7.5).
 *
 * Cada analizador devuelve un sobre: { status, coverage, limitations, data }.
 * - coverage: cuántos archivos de código se descubrieron, analizaron y omitieron, y por qué.
 * - limitations: lo que el analizador no puede afirmar con este alcance.
 * - status: 'complete' si no se omitió nada, 'partial' si se omitió algo, 'insufficient' si no se analizó nada.
 */
/** Directorios que nunca se recorren: dependencias, builds y salidas generadas. */
export declare const EXCLUDED_DIRS: string[];
export declare const LANGUAGE_BY_EXT: Record<string, string>;
export interface CodeFile {
    path: string;
    relativePath: string;
    ext: string;
    language: string;
    generated: boolean;
}
export type SkipReason = 'generated' | 'unsupported_language' | 'unreadable';
export interface Coverage {
    files_discovered: number;
    files_analyzed: number;
    files_skipped: number;
    skipped_reasons: Record<string, number>;
    languages: Record<string, number>;
    excluded_dirs: string[];
}
export interface Envelope<T> {
    status: 'complete' | 'partial' | 'insufficient';
    coverage: Coverage;
    limitations: string[];
    data: T;
}
/** Recorre el proyecto y devuelve los archivos de código, sin entrar en EXCLUDED_DIRS. */
export declare function walkProject(root: string): {
    files: CodeFile[];
    excludedDirs: string[];
};
/** Indica si un resultado de herramienta ya viene con el sobre de cobertura. */
export declare function isEnvelope(value: unknown): value is Envelope<unknown>;
export declare function analyzeDependencies(root: string): Envelope<Record<string, string[]>>;
export declare function detectCircularDependencies(root: string): Envelope<{
    cycles: string[][];
    count: number;
}>;
export declare function analyzeModuleStructure(root: string): Envelope<{
    modules: Record<string, unknown>;
    relations: Array<{
        from: string;
        to: string;
        edges: number;
    }>;
}>;
export declare function identifyPatterns(root: string): Envelope<{
    patterns: string[];
    confirmed: string[];
    inferred: string[];
    evidence: string[];
    classification: 'confirmed' | 'inferred' | 'mixed';
}>;
interface LineCount {
    total: number;
    blank: number;
    comment: number;
    code: number;
}
/**
 * Cuenta líneas por tipo. Detección por línea y aproximada:
 * los bloques /* … *\/ se cuentan como comentario; los docstrings de Python cuentan como código.
 */
export declare function countLines(content: string, language: string): LineCount;
export interface CodeMetrics {
    totalFiles: number;
    totalLines: number;
    codeLines: number;
    commentLines: number;
    blankLines: number;
    totalSizeBytes: number;
    averageLinesPerFile: number;
    scannedAt: string;
}
export declare function calculateMetrics(root: string): Envelope<CodeMetrics>;
export {};
