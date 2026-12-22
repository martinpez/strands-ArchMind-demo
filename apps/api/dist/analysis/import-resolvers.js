"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildIndexes = buildIndexes;
exports.scanFileImports = scanFileImports;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const EMPTY_SCAN = () => ({ resolved: [], unresolvedRelative: 0, external: 0 });
/* ==================== Índices del proyecto ==================== */
function buildIndexes(files, contents, root) {
    const python = new Map();
    const javaFqn = new Map();
    const javaPackages = new Map();
    const csharpNamespaces = new Map();
    for (const file of files) {
        const content = contents.get(file.path);
        if (content === undefined)
            continue;
        if (file.language === 'Python') {
            const rel = path_1.default.relative(root, file.path).replace(/\.py$/, '');
            const parts = rel.split(path_1.default.sep);
            if (parts[parts.length - 1] === '__init__')
                parts.pop();
            if (parts.length > 0)
                python.set(parts.join('.'), file.path);
        }
        if (file.language === 'Java') {
            const pkg = content.match(/^\s*package\s+([\w.]+)\s*;/m)?.[1] ?? '';
            const className = path_1.default.basename(file.path, '.java');
            javaFqn.set(pkg ? `${pkg}.${className}` : className, file.path);
            push(javaPackages, pkg, file.path);
        }
        if (file.language === 'C#') {
            const ns = content.match(/^\s*namespace\s+([\w.]+)/m)?.[1];
            if (ns)
                push(csharpNamespaces, ns, file.path);
        }
    }
    return { root, python, javaFqn, javaPackages, csharpNamespaces };
}
function push(map, key, value) {
    const list = map.get(key);
    if (list)
        list.push(value);
    else
        map.set(key, [value]);
}
/* ==================== Punto de entrada ==================== */
function scanFileImports(file, content, idx) {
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
function resolveJsImport(fromFile, raw) {
    const base = path_1.default.resolve(path_1.default.dirname(fromFile), raw);
    const candidates = [
        base,
        `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}.mjs`,
        path_1.default.join(base, 'index.ts'), path_1.default.join(base, 'index.js'),
    ];
    // Imports estilo ESM de TypeScript: "./x.js" apunta a "./x.ts"
    if (raw.endsWith('.js')) {
        const tsBase = base.replace(/\.js$/, '');
        candidates.push(`${tsBase}.ts`, `${tsBase}.tsx`);
    }
    for (const candidate of candidates) {
        if (isFile(candidate))
            return candidate;
    }
    return undefined;
}
function scanJs(content, fromFile) {
    const result = EMPTY_SCAN();
    // import x from 'm' · import 'm' · import('m') · require('m') · export x from 'm'
    const importRegex = /(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
        const raw = match[1];
        if (!raw.startsWith('.') && !raw.startsWith('/')) {
            result.external++;
            continue;
        }
        const target = resolveJsImport(fromFile, raw);
        if (target)
            result.resolved.push(target);
        else
            result.unresolvedRelative++;
    }
    return result;
}
/* ==================== Python ==================== */
function scanPython(content, fromFile, idx) {
    const result = EMPTY_SCAN();
    const fromRegex = /^\s*from\s+(\.*)([\w.]*)\s+import\s+([^\n#]+)/gm;
    const plainRegex = /^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)/gm;
    let match;
    while ((match = fromRegex.exec(content)) !== null) {
        const dots = match[1].length;
        const moduleName = match[2];
        const names = match[3].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
        if (dots > 0) {
            resolvePythonRelative(fromFile, dots, moduleName, names, result);
        }
        else {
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
function pythonModuleFile(base, parts) {
    const p = path_1.default.join(base, ...parts);
    if (isFile(`${p}.py`))
        return `${p}.py`;
    if (isFile(path_1.default.join(p, '__init__.py')))
        return path_1.default.join(p, '__init__.py');
    return undefined;
}
function resolvePythonRelative(fromFile, dots, moduleName, names, result) {
    let base = path_1.default.dirname(fromFile);
    for (let i = 1; i < dots; i++)
        base = path_1.default.dirname(base);
    const parts = moduleName ? moduleName.split('.') : [];
    const target = parts.length > 0 ? pythonModuleFile(base, parts) : path_1.default.join(base, '__init__.py');
    const submodules = names.map((name) => pythonModuleFile(base, [...parts, name])).filter((f) => !!f);
    if (!target && submodules.length === 0) {
        result.unresolvedRelative++;
        return;
    }
    if (target && isFile(target))
        result.resolved.push(target);
    result.resolved.push(...submodules);
}
function resolvePythonAbsolute(moduleName, names, idx, result) {
    const found = findPythonModule(moduleName, idx);
    if (found)
        result.resolved.push(found);
    else
        result.external++;
    for (const name of names) {
        const sub = findPythonModule(`${moduleName}.${name}`, idx);
        if (sub)
            result.resolved.push(sub);
    }
}
/** Busca un módulo del proyecto por nombre exacto o, si es único, por sufijo (p. ej. "app.models" → "backend.app.models"). */
function findPythonModule(moduleName, idx) {
    if (!moduleName)
        return undefined;
    const exact = idx.python.get(moduleName);
    if (exact)
        return exact;
    const suffixMatches = [...idx.python.entries()]
        .filter(([key]) => key.endsWith(`.${moduleName}`))
        .map(([, file]) => file);
    return suffixMatches.length === 1 ? suffixMatches[0] : undefined;
}
/* ==================== Java ==================== */
function scanJava(content, fromFile, idx) {
    const result = EMPTY_SCAN();
    const importRegex = /^\s*import\s+(static\s+)?([\w.]+)(\.\*)?\s*;/gm;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
        const isStatic = !!match[1];
        const name = match[2];
        const wildcard = !!match[3];
        if (wildcard) {
            const files = idx.javaPackages.get(name) ?? [];
            const others = files.filter((f) => f !== fromFile);
            if (others.length > 0)
                result.resolved.push(...others);
            else
                result.external++;
            continue;
        }
        // Un import estático o de clase anidada apunta a un miembro: se prueba quitando segmentos finales
        let candidate = name;
        let file;
        for (let attempt = 0; attempt < (isStatic ? 2 : 1) && !file; attempt++) {
            file = idx.javaFqn.get(candidate);
            if (!file)
                candidate = candidate.slice(0, candidate.lastIndexOf('.'));
        }
        if (file && file !== fromFile)
            result.resolved.push(file);
        else if (!file)
            result.external++;
    }
    return result;
}
/* ==================== C# ==================== */
function scanCSharp(content, fromFile, idx) {
    const result = EMPTY_SCAN();
    const usingRegex = /^\s*using\s+(static\s+)?([\w.]+)\s*;/gm;
    let match;
    while ((match = usingRegex.exec(content)) !== null) {
        const files = (idx.csharpNamespaces.get(match[2]) ?? []).filter((f) => f !== fromFile);
        if (files.length > 0)
            result.resolved.push(...files);
        else
            result.external++;
    }
    return result;
}
/* ==================== Utilidades ==================== */
function isFile(p) {
    try {
        return fs_1.default.statSync(p).isFile();
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=import-resolvers.js.map