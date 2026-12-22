"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LANGUAGE_BY_EXT = exports.EXCLUDED_DIRS = void 0;
exports.walkProject = walkProject;
exports.isEnvelope = isEnvelope;
exports.analyzeDependencies = analyzeDependencies;
exports.detectCircularDependencies = detectCircularDependencies;
exports.analyzeModuleStructure = analyzeModuleStructure;
exports.identifyPatterns = identifyPatterns;
exports.countLines = countLines;
exports.calculateMetrics = calculateMetrics;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const import_resolvers_1 = require("./import-resolvers");
/**
 * Analizadores de código con cobertura explícita (E7 · 7.5).
 *
 * Cada analizador devuelve un sobre: { status, coverage, limitations, data }.
 * - coverage: cuántos archivos de código se descubrieron, analizaron y omitieron, y por qué.
 * - limitations: lo que el analizador no puede afirmar con este alcance.
 * - status: 'complete' si no se omitió nada, 'partial' si se omitió algo, 'insufficient' si no se analizó nada.
 */
/** Directorios que nunca se recorren: dependencias, builds y salidas generadas. */
exports.EXCLUDED_DIRS = [
    'node_modules', '.git', '.next', 'dist', 'build', '.angular', 'target', 'bin', 'obj',
    '.vscode', '.idea', 'out', 'coverage', '.mvn', '.gradle', '__pycache__', '.venv', 'venv', 'vendor',
];
/** Archivos generados o de bloqueo: se descubren pero no se analizan. */
const GENERATED_FILE = /(\.min\.(js|css)|\.map|^package-lock\.json|^yarn\.lock|^pnpm-lock\.yaml)$/i;
exports.LANGUAGE_BY_EXT = {
    '.ts': 'TypeScript', '.tsx': 'TypeScript',
    '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
    '.java': 'Java', '.py': 'Python', '.cs': 'C#', '.go': 'Go', '.rs': 'Rust', '.php': 'PHP', '.kt': 'Kotlin',
};
/** Lenguajes cuyos imports sabe leer el analizador de dependencias. */
const DEPENDENCY_LANGUAGES = ['TypeScript', 'JavaScript', 'Python', 'Java', 'C#'];
/** Recorre el proyecto y devuelve los archivos de código, sin entrar en EXCLUDED_DIRS. */
function walkProject(root) {
    const files = [];
    const excluded = new Set();
    function walk(dir) {
        let entries;
        try {
            entries = fs_1.default.readdirSync(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            const full = path_1.default.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (exports.EXCLUDED_DIRS.includes(entry.name)) {
                    excluded.add(entry.name);
                }
                else {
                    walk(full);
                }
                continue;
            }
            if (!entry.isFile())
                continue;
            const ext = path_1.default.extname(entry.name).toLowerCase();
            const language = exports.LANGUAGE_BY_EXT[ext];
            if (!language)
                continue;
            files.push({
                path: full,
                relativePath: path_1.default.relative(root, full),
                ext,
                language,
                generated: GENERATED_FILE.test(entry.name),
            });
        }
    }
    walk(root);
    return { files, excludedDirs: [...excluded].sort() };
}
/** Construye el sobre con cobertura y estado a partir de lo descubierto y lo omitido. */
function envelope(data, discovered, analyzedCount, skipped, excludedDirs, limitations) {
    const skipped_reasons = {};
    for (const { reason } of skipped) {
        skipped_reasons[reason] = (skipped_reasons[reason] ?? 0) + 1;
    }
    const languages = {};
    for (const file of discovered) {
        languages[file.language] = (languages[file.language] ?? 0) + 1;
    }
    const allLimitations = [...limitations];
    if (excludedDirs.length > 0) {
        allLimitations.push(`Directorios excluidos del análisis: ${excludedDirs.join(', ')}.`);
    }
    const status = analyzedCount === 0 ? 'insufficient' : skipped.length > 0 ? 'partial' : 'complete';
    return {
        status,
        coverage: {
            files_discovered: discovered.length,
            files_analyzed: analyzedCount,
            files_skipped: skipped.length,
            skipped_reasons,
            languages,
            excluded_dirs: excludedDirs,
        },
        limitations: allLimitations,
        data,
    };
}
/** Indica si un resultado de herramienta ya viene con el sobre de cobertura. */
function isEnvelope(value) {
    return !!value && typeof value === 'object' && 'data' in value && 'coverage' in value;
}
function analyzeDependencyIndex(root) {
    const { files, excludedDirs } = walkProject(root);
    const index = new Map();
    const skipped = [];
    const contents = new Map();
    let unresolved = 0;
    const candidates = [];
    for (const file of files) {
        if (file.generated) {
            skipped.push({ file, reason: 'generated' });
            continue;
        }
        if (!DEPENDENCY_LANGUAGES.includes(file.language)) {
            skipped.push({ file, reason: 'unsupported_language' });
            continue;
        }
        try {
            contents.set(file.path, fs_1.default.readFileSync(file.path, 'utf-8'));
            candidates.push(file);
        }
        catch {
            skipped.push({ file, reason: 'unreadable' });
        }
    }
    const indexes = (0, import_resolvers_1.buildIndexes)(candidates, contents, root);
    for (const file of candidates) {
        const scan = (0, import_resolvers_1.scanFileImports)(file, contents.get(file.path), indexes);
        unresolved += scan.unresolvedRelative;
        index.set(file.path, new Set(scan.resolved));
    }
    const analyzed = candidates.length;
    const limitations = [
        'Solo se cuentan imports entre archivos del proyecto. Las librerías externas (npm, pip, Maven, NuGet, JDK) no se cuentan.',
        'TypeScript/JavaScript: imports relativos. Python: imports relativos y absolutos dentro del proyecto. Java: import por paquete y clase. C#: using por namespace.',
    ];
    if (unresolved > 0) {
        limitations.push(`${unresolved} import(s) relativos no se pudieron resolver a un archivo del proyecto.`);
    }
    const otherLanguages = skipped.filter((s) => s.reason === 'unsupported_language');
    if (otherLanguages.length > 0) {
        const names = [...new Set(otherLanguages.map((s) => s.file.language))].join(', ');
        limitations.push(`Archivos de otros lenguajes (${names}) no se analizaron: ${otherLanguages.length}.`);
    }
    const data = serializeIndex(index);
    return {
        index,
        envelope: envelope(data, files, analyzed, skipped, excludedDirs, limitations),
    };
}
function serializeIndex(index) {
    const result = {};
    for (const [source, targets] of index.entries()) {
        if (targets.size > 0)
            result[source] = Array.from(targets);
    }
    return result;
}
function analyzeDependencies(root) {
    return analyzeDependencyIndex(root).envelope;
}
function findCycles(index) {
    const cycles = [];
    const visited = new Set();
    const recStack = new Set();
    const pathStack = [];
    function dfs(node) {
        visited.add(node);
        recStack.add(node);
        pathStack.push(node);
        for (const target of index.get(node) ?? []) {
            if (!visited.has(target)) {
                dfs(target);
            }
            else if (recStack.has(target)) {
                cycles.push(pathStack.slice(pathStack.indexOf(target)));
            }
        }
        pathStack.pop();
        recStack.delete(node);
    }
    for (const node of index.keys()) {
        if (!visited.has(node))
            dfs(node);
    }
    return cycles;
}
function detectCircularDependencies(root) {
    const { index, envelope: deps } = analyzeDependencyIndex(root);
    const cycles = findCycles(index);
    return {
        ...deps,
        data: { cycles, count: cycles.length },
    };
}
/* ==================== Estructura de módulos ==================== */
/** Primer nivel del proyecto donde vive un archivo; los archivos sueltos van a "(raíz)". */
function moduleOf(root, file) {
    const rel = path_1.default.relative(root, file);
    const [first, rest] = rel.split(path_1.default.sep);
    return rest === undefined ? '(raíz)' : first;
}
function analyzeModuleStructure(root) {
    const { index, envelope: deps } = analyzeDependencyIndex(root);
    const modules = {};
    try {
        for (const entry of fs_1.default.readdirSync(root, { withFileTypes: true })) {
            if (!entry.isDirectory() || exports.EXCLUDED_DIRS.includes(entry.name))
                continue;
            modules[entry.name] = describeModule(root, entry.name);
        }
    }
    catch {
        /* raíz no legible: sin módulos */
    }
    const counts = new Map();
    for (const [source, targets] of index.entries()) {
        for (const target of targets) {
            const from = moduleOf(root, source);
            const to = moduleOf(root, target);
            if (from === to)
                continue;
            const key = `${from}\u0000${to}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    const relations = [...counts.entries()].map(([key, edges]) => {
        const [from, to] = key.split('\u0000');
        return { from, to, edges };
    });
    const limitations = [...deps.limitations];
    if (relations.length === 0) {
        limitations.push('No se detectaron relaciones entre módulos. Puede faltar cobertura del analizador, no necesariamente ausencia de relaciones.');
    }
    return {
        ...deps,
        limitations,
        data: { modules, relations },
    };
}
/** Busca un manifiesto en la carpeta del módulo o en sus subcarpetas directas (profundidad 2). */
function hasManifest(dir, matches, depth = 2) {
    let entries;
    try {
        entries = fs_1.default.readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return false;
    }
    if (entries.some((e) => e.isFile() && matches(e.name)))
        return true;
    if (depth <= 1)
        return false;
    return entries.some((e) => e.isDirectory() && !exports.EXCLUDED_DIRS.includes(e.name) && hasManifest(path_1.default.join(dir, e.name), matches, depth - 1));
}
function describeModule(root, name) {
    const full = path_1.default.join(root, name);
    const lower = name.toLowerCase();
    let layer = 'unknown';
    if (lower.includes('front') || lower.includes('ui'))
        layer = 'presentation';
    else if (lower.includes('api') || lower.includes('backend') || lower.includes('service'))
        layer = 'application';
    else if (lower.includes('domain') || lower.includes('core'))
        layer = 'domain';
    else if (lower.includes('infra') || lower.includes('persist') || lower.includes('data'))
        layer = 'infrastructure';
    const hasCsproj = hasManifest(full, (f) => f.endsWith('.csproj'));
    const hasPackageJson = hasManifest(full, (f) => f === 'package.json');
    const hasPomXml = hasManifest(full, (f) => f === 'pom.xml');
    return {
        path: full,
        layer,
        hasPackageJson,
        hasPomXml,
        hasCsproj,
        type: hasPackageJson ? 'frontend_or_api' : hasPomXml ? 'java_module' : hasCsproj ? 'dotnet_module' : 'library',
    };
}
/* ==================== Patrones ==================== */
/** Capa MVC de un segmento de ruta. Los nombres se comparan sin distinguir mayúsculas. */
const MVC_LAYERS = [
    { layer: 'presentación', pattern: /^(controllers?|routes?|routers?|endpoints?|api)$/i },
    { layer: 'servicios', pattern: /^services?$/i },
    { layer: 'datos', pattern: /^(models?|entities|entity|repositor(y|ies))$/i },
];
const HEX_LAYERS = [
    { layer: 'dominio', pattern: /^(domain|core)$/i },
    { layer: 'adaptadores', pattern: /^(adapters?|infrastructure|infra)$/i },
];
/** Capa de un archivo: la carpeta más cercana al archivo que coincida con alguna de las capas. */
function layerOf(root, file, layers) {
    const segments = path_1.default.relative(root, file).split(path_1.default.sep).slice(0, -1).reverse();
    for (const segment of segments) {
        const match = layers.find((l) => l.pattern.test(segment));
        if (match)
            return match.layer;
    }
    return undefined;
}
/** Cuenta las aristas entre dos capas en ambos sentidos a partir del grafo de imports. */
function layerEdges(root, index, layers) {
    const counts = new Map();
    for (const [source, targets] of index.entries()) {
        const from = layerOf(root, source, layers);
        if (!from)
            continue;
        for (const target of targets) {
            const to = layerOf(root, target, layers);
            if (!to || to === from)
                continue;
            const key = `${from}→${to}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    return counts;
}
function identifyPatterns(root) {
    const { files, excludedDirs } = walkProject(root);
    const { index } = analyzeDependencyIndex(root);
    const confirmed = [];
    const inferred = [];
    const evidence = [];
    let lower = [];
    try {
        lower = fs_1.default.readdirSync(root, { withFileTypes: true })
            .filter((e) => e.isDirectory() && !exports.EXCLUDED_DIRS.includes(e.name))
            .map((e) => e.name.toLowerCase());
    }
    catch {
        /* raíz no legible */
    }
    // Capas MVC: confirmada si las tres capas tienen imports y ninguno va en sentido contrario
    const mvc = layerEdges(root, index, MVC_LAYERS);
    const mvcReverse = [...mvc.keys()].filter((k) => {
        const [from, to] = k.split('→');
        const order = ['presentación', 'servicios', 'datos'];
        return order.indexOf(from) > order.indexOf(to);
    });
    if (mvc.size > 0 && mvcReverse.length === 0) {
        confirmed.push('Capas MVC (presentación → servicios → datos)');
        evidence.push(`Imports entre capas en un solo sentido: ${[...mvc.entries()].map(([k, v]) => `${k} (${v})`).join(', ')}`);
    }
    // Hexagonal: los adaptadores dependen del dominio y el dominio no depende de los adaptadores
    const hex = layerEdges(root, index, HEX_LAYERS);
    if ((hex.get('adaptadores→dominio') ?? 0) > 0 && !hex.has('dominio→adaptadores')) {
        confirmed.push('Hexagonal (Puertos y Adaptadores)');
        evidence.push(`Adaptadores importan del dominio (${hex.get('adaptadores→dominio')}) y el dominio no importa de los adaptadores`);
    }
    // Microservicios: varias unidades desplegables independientes
    const deployable = new Set();
    for (const file of files) {
        const name = path_1.default.basename(file.path);
        if (name === 'Dockerfile' || name === 'pom.xml' || name === 'package.json' || name.endsWith('.csproj')) {
            const unit = path_1.default.relative(root, path_1.default.dirname(file.path)).split(path_1.default.sep)[0] || '(raíz)';
            if (unit !== '(raíz)')
                deployable.add(unit);
        }
    }
    if (deployable.size >= 2) {
        confirmed.push('Microservicios');
        evidence.push(`${deployable.size} unidades desplegables con manifiesto propio: ${[...deployable].join(', ')}`);
    }
    // Inferidos desde nombres de carpetas: no hay comprobación contra el código
    if (lower.some((n) => n.includes('front') || n.includes('ui')) && lower.some((n) => n.includes('api') || n.includes('backend'))) {
        inferred.push('Capas (frontend + backend)');
        evidence.push('Carpetas separadas para presentación y aplicación (por nombre)');
    }
    if (lower.some((n) => n.includes('module') || n.includes('modulo'))) {
        inferred.push('Monolito modular');
        evidence.push('Carpetas con nombre de módulo detectadas (por nombre)');
    }
    const patterns = [...confirmed, ...inferred];
    if (patterns.length === 0) {
        patterns.push('No determinado');
        evidence.push('Estructura no coincide con patrones conocidos');
    }
    const classification = confirmed.length > 0 && inferred.length > 0
        ? 'mixed'
        : confirmed.length > 0 ? 'confirmed' : 'inferred';
    return envelope({ patterns, confirmed, inferred, evidence, classification }, files, files.length, [], excludedDirs, [
        'Los patrones confirmados se comprueban con el grafo de imports y la estructura de carpetas.',
        'Los patrones inferidos solo se basan en nombres de carpetas, no en el contenido del código.',
    ]);
}
/**
 * Cuenta líneas por tipo. Detección por línea y aproximada:
 * los bloques /* … *\/ se cuentan como comentario; los docstrings de Python cuentan como código.
 */
function countLines(content, language) {
    const lines = content.split(/\r?\n/);
    const hashComments = language === 'Python';
    let blank = 0;
    let comment = 0;
    let inBlock = false;
    for (const raw of lines) {
        const line = raw.trim();
        if (!line) {
            blank++;
            continue;
        }
        if (inBlock) {
            comment++;
            if (line.includes('*/'))
                inBlock = false;
            continue;
        }
        if (line.startsWith('/*')) {
            comment++;
            if (!line.includes('*/'))
                inBlock = true;
            continue;
        }
        if (line.startsWith('//') || (hashComments && line.startsWith('#'))) {
            comment++;
        }
    }
    const total = lines.length;
    return { total, blank, comment, code: total - blank - comment };
}
function calculateMetrics(root) {
    const { files, excludedDirs } = walkProject(root);
    const analyzed = [];
    const skipped = [];
    const metrics = {
        totalFiles: 0,
        totalLines: 0,
        codeLines: 0,
        commentLines: 0,
        blankLines: 0,
        totalSizeBytes: 0,
        averageLinesPerFile: 0,
        scannedAt: new Date().toISOString(),
    };
    for (const file of files) {
        if (file.generated) {
            skipped.push({ file, reason: 'generated' });
            continue;
        }
        let content;
        try {
            content = fs_1.default.readFileSync(file.path, 'utf-8');
        }
        catch {
            skipped.push({ file, reason: 'unreadable' });
            continue;
        }
        const lines = countLines(content, file.language);
        analyzed.push(file);
        metrics.totalFiles++;
        metrics.totalLines += lines.total;
        metrics.codeLines += lines.code;
        metrics.commentLines += lines.comment;
        metrics.blankLines += lines.blank;
        metrics.totalSizeBytes += Buffer.byteLength(content, 'utf-8');
    }
    metrics.averageLinesPerFile = metrics.totalFiles > 0 ? Math.round(metrics.totalLines / metrics.totalFiles) : 0;
    return envelope(metrics, files, analyzed.length, skipped, excludedDirs, [
        'Clasificación de comentarios aproximada, por línea. Los docstrings de Python cuentan como código.',
        'El volumen no indica calidad ni deuda técnica por sí mismo.',
    ]);
}
//# sourceMappingURL=analyzers.js.map