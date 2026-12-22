import fs from 'fs';
import path from 'path';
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

const EMPTY_SCAN = (): ImportScan => ({ resolved: [], unresolvedRelative: 0, external: 0 });

/* ==================== Índices del proyecto ==================== */

export function buildIndexes(files: CodeFile[], contents: Map<string, string>, root: string): ProjectIndexes {
  const python = new Map<string, string>();
  const javaFqn = new Map<string, string>();
  const javaPackages = new Map<string, string[]>();
  const csharpNamespaces = new Map<string, string[]>();

  for (const file of files) {
    const content = contents.get(file.path);
    if (content === undefined) continue;

    if (file.language === 'Python') {
      const rel = path.relative(root, file.path).replace(/\.py$/, '');
      const parts = rel.split(path.sep);
      if (parts[parts.length - 1] === '__init__') parts.pop();
      if (parts.length > 0) python.set(parts.join('.'), file.path);
    }

    if (file.language === 'Java') {
      const pkg = content.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1] ?? '';
      const className = path.basename(file.path, '.java');
      javaFqn.set(pkg ? `${pkg}.${className}` : className, file.path);
      push(javaPackages, pkg, file.path);
    }

    if (file.language === 'C#') {
      const ns = content.match(/^\s*namespace\s+([\w.]+)/m)?.[1];
      if (ns) push(csharpNamespaces, ns, file.path);
    }
  }

  return { root, python, javaFqn, javaPackages, csharpNamespaces };
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/* ==================== Punto de entrada ==================== */

export function scanFileImports(file: CodeFile, content: string, idx: ProjectIndexes): ImportScan {
  switch (file.language) {
    case 'TypeScript':
    case 'JavaScript':
      return scanJs(content, file.path);
    case 'Python':
      return scanPython(content, file.path, idx);
    case 'Java':
      return scanJava(content, file.path, idx);
    case 'C#':
      return scanCSharp(content, file.path, idx);
    default:
      return EMPTY_SCAN();
  }
}

/* ==================== TypeScript / JavaScript ==================== */

/** Resuelve un import relativo a un archivo existente del proyecto, probando extensiones e index. */
function resolveJsImport(fromFile: string, raw: string): string | undefined {
  const base = path.resolve(path.dirname(fromFile), raw);
  const candidates = [
    base,
    `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.mjs`,
    path.join(base, 'index.ts'), path.join(base, 'index.js'),
  ];
  // Imports estilo ESM de TypeScript: "./x.js" apunta a "./x.ts"
  if (raw.endsWith('.js')) {
    const tsBase = base.replace(/\.js$/, '');
    candidates.push(`${tsBase}.ts`, `${tsBase}.tsx`);
  }

  for (const candidate of candidates) {
    if (isFile(candidate)) return candidate;
  }
  return undefined;
}

function scanJs(content: string, fromFile: string): ImportScan {
  const result = EMPTY_SCAN();
  // import x from 'm' · import 'm' · import('m') · require('m') · export x from 'm'
  const importRegex = /(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null;

  while ((match = importRegex.exec(content)) !== null) {
    const raw = match[1];
    if (!raw.startsWith('.') && !raw.startsWith('/')) {
      result.external++;
      continue;
    }
    const target = resolveJsImport(fromFile, raw);
    if (target) result.resolved.push(target);
    else result.unresolvedRelative++;
  }
  return result;
}

/* ==================== Python ==================== */

function scanPython(content: string, fromFile: string, idx: ProjectIndexes): ImportScan {
  const result = EMPTY_SCAN();
  const fromRegex = /^\s*from\s+(\.*)([\w.]*)\s+import\s+([^\n#]+)/gm;
  const plainRegex = /^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)/gm;
  let match: RegExpExecArray | null;

  while ((match = fromRegex.exec(content)) !== null) {
    const dots = match[1].length;
    const moduleName = match[2];
    const names = match[3].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);

    if (dots > 0) {
      resolvePythonRelative(fromFile, dots, moduleName, names, result);
    } else {
      resolvePythonAbsolute(moduleName, names, idx, result);
    }
  }

  while ((match = plainRegex.exec(content)) !== null) {
    for (const name of match[1].split(',').map((n) => n.trim())) {
      resolvePythonAbsolute(name, [], idx, result);
    }
  }
  return result;
}

function pythonModuleFile(base: string, parts: string[]): string | undefined {
  const p = path.join(base, ...parts);
  if (isFile(`${p}.py`)) return `${p}.py`;
  if (isFile(path.join(p, '__init__.py'))) return path.join(p, '__init__.py');
  return undefined;
}

function resolvePythonRelative(fromFile: string, dots: number, moduleName: string, names: string[], result: ImportScan): void {
  let base = path.dirname(fromFile);
  for (let i = 1; i < dots; i++) base = path.dirname(base);

  const parts = moduleName ? moduleName.split('.') : [];
  const target = parts.length > 0 ? pythonModuleFile(base, parts) : path.join(base, '__init__.py');
  const submodules = names.map((name) => pythonModuleFile(base, [...parts, name])).filter((f): f is string => !!f);

  if (!target && submodules.length === 0) {
    result.unresolvedRelative++;
    return;
  }
  if (target && isFile(target)) result.resolved.push(target);
  result.resolved.push(...submodules);
}

function resolvePythonAbsolute(moduleName: string, names: string[], idx: ProjectIndexes, result: ImportScan): void {
  const found = findPythonModule(moduleName, idx);
  if (found) result.resolved.push(found);
  else result.external++;

  for (const name of names) {
    const sub = findPythonModule(`${moduleName}.${name}`, idx);
    if (sub) result.resolved.push(sub);
  }
}

/** Busca un módulo del proyecto por nombre exacto o, si es único, por sufijo (p. ej. "app.models" → "backend.app.models"). */
function findPythonModule(moduleName: string, idx: ProjectIndexes): string | undefined {
  if (!moduleName) return undefined;
  const exact = idx.python.get(moduleName);
  if (exact) return exact;

  const suffixMatches = [...idx.python.entries()]
    .filter(([key]) => key.endsWith(`.${moduleName}`))
    .map(([, file]) => file);
  return suffixMatches.length === 1 ? suffixMatches[0] : undefined;
}

/* ==================== Java ==================== */

function scanJava(content: string, fromFile: string, idx: ProjectIndexes): ImportScan {
  const result = EMPTY_SCAN();
  const importRegex = /^\s*import\s+(static\s+)?([\w.]+)(\.\*)?\s*;/gm;
  let match: RegExpExecArray | null;

  while ((match = importRegex.exec(content)) !== null) {
    const isStatic = !!match[1];
    const name = match[2];
    const wildcard = !!match[3];

    if (wildcard) {
      const files = idx.javaPackages.get(name) ?? [];
      const others = files.filter((f) => f !== fromFile);
      if (others.length > 0) result.resolved.push(...others);
      else result.external++;
      continue;
    }

    // Un import estático o de clase anidada apunta a un miembro: se prueba quitando segmentos finales
    let candidate = name;
    let file: string | undefined;
    for (let attempt = 0; attempt < (isStatic ? 2 : 1) && !file; attempt++) {
      file = idx.javaFqn.get(candidate);
      if (!file) candidate = candidate.slice(0, candidate.lastIndexOf('.'));
    }
    if (file && file !== fromFile) result.resolved.push(file);
    else if (!file) result.external++;
  }
  return result;
}

/* ==================== C# ==================== */

function scanCSharp(content: string, fromFile: string, idx: ProjectIndexes): ImportScan {
  const result = EMPTY_SCAN();
  const usingRegex = /^\s*using\s+(static\s+)?([\w.]+)\s*;/gm;
  let match: RegExpExecArray | null;

  while ((match = usingRegex.exec(content)) !== null) {
    const files = (idx.csharpNamespaces.get(match[2]) ?? []).filter((f) => f !== fromFile);
    if (files.length > 0) result.resolved.push(...files);
    else result.external++;
  }
  return result;
}

/* ==================== Utilidades ==================== */

function isFile(p: string): boolean {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}
