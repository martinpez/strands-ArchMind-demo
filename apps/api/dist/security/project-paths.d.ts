/**
 * Validación de rutas de proyecto (E9 · 9.1).
 *
 * Solo se leen directorios dentro de las raíces autorizadas. Por defecto la raíz es
 * el directorio personal del usuario; se puede cambiar con ARCHMIND_ALLOWED_ROOTS
 * (rutas separadas por el separador de rutas del sistema, ':' en Linux/macOS, ';' en Windows).
 * La ruta se resuelve con realpath, así que los ".." y los enlaces simbólicos que salen
 * de la raíz quedan fuera.
 */
export interface PathCheckError {
    status: number;
    error: string;
}
export declare function allowedRoots(): string[];
/** Devuelve null si la ruta es un directorio autorizado; si no, el error HTTP a devolver. */
export declare function checkProjectPath(projectPath: unknown): PathCheckError | null;
