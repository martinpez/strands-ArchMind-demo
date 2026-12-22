import type { CodeFile } from './analyzers';
/**
 * Resolución de imports por lenguaje (E9 · 9.2).
 *
 * - TypeScript/JavaScript: imports relativos a archivos del proyecto.
 * - Python: imports relativos (`from . import x`) y absolutos resueltos contra la raíz del proyecto
 *   o, si son únicos, contra los módulos del proyecto. Lo que no se resuelve se cuenta como externo.
 * - Java: `import pkg.Clase;` contra el paquete declarado en cada archivo. Los imports
 *   con comodín (`pkg.*`) apuntan a todos los archivos de ese paquete.
 * - C#: `using Ns;` contra los namespaces declarados en cada archivo.
 *
 * Un import que apunta a algo fuera del proyecto (librerías, JDK, paquetes npm) se cuenta como externo,
 * no como no resuelto.
 */
export interface ImportScan {
    resolved: string[];
    /** Imports relativos de TypeScript/JavaScript/Python que apuntan dentro del proyecto pero no existen */
    unresolvedRelative: number;
    external: number;
}
export interface ProjectIndexes {
    root: string;
    python: Map<string, string>;
    javaFqn: Map<string, string>;
    javaPackages: Map<string, string[]>;
    csharpNamespaces: Map<string, string[]>;
}
export declare function buildIndexes(files: CodeFile[], contents: Map<string, string>, root: string): ProjectIndexes;
export declare function scanFileImports(file: CodeFile, content: string, idx: ProjectIndexes): ImportScan;
