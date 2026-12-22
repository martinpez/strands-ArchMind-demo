import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import fs from 'fs';
import path from 'path';
import { checkProjectPath } from '../../apps/api/src/security/project-paths';

const server = new Server(
  {
    name: 'archmind-code-analysis',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'analyze_dependencies',
      description: 'Analiza dependencias entre módulos/componentes del proyecto',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'detect_circular_dependencies',
      description: 'Detecta ciclos en el grafo de dependencias',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'analyze_module_structure',
      description: 'Analiza la organización de módulos y capas del proyecto',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'identify_architecture_patterns',
      description: 'Identifica patrones arquitectónicos basados en la estructura',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'calculate_code_metrics',
      description: 'Calcula métricas de código (archivos, líneas, componentes)',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
        },
        required: ['projectPath'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const projectPath = args?.projectPath as string;

  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    throw new Error(pathError.error);
  }

  if (name === 'analyze_dependencies') {
    const deps = buildDependencyIndex(projectPath);
    return {
      content: [{ type: 'text', text: JSON.stringify(serializeDeps(deps), null, 2) }],
    };
  }

  if (name === 'detect_circular_dependencies') {
    const deps = buildDependencyIndex(projectPath);
    const cycles = findCycles(deps);
    return {
      content: [{ type: 'text', text: JSON.stringify({ cycles, count: cycles.length }, null, 2) }],
    };
  }

  if (name === 'analyze_module_structure') {
    const structure = analyzeModules(projectPath);
    return {
      content: [{ type: 'text', text: JSON.stringify(structure, null, 2) }],
    };
  }

  if (name === 'identify_architecture_patterns') {
    const patterns = identifyPatterns(projectPath);
    return {
      content: [{ type: 'text', text: JSON.stringify(patterns, null, 2) }],
    };
  }

  if (name === 'calculate_code_metrics') {
    const metrics = calculateMetrics(projectPath);
    return {
      content: [{ type: 'text', text: JSON.stringify(metrics, null, 2) }],
    };
  }

  throw new Error(`Herramienta desconocida: ${name}`);
});

/* ---------- Implementaciones internas ---------- */

function buildDependencyIndex(projectPath: string): Map<string, Set<string>> {
  const index = new Map<string, Set<string>>();
  const IGNORE_DIRS = ['node_modules', '.git', '.next', 'dist', 'build', '.angular', 'target', 'bin', 'obj'];

  function walk(dir: string) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (IGNORE_DIRS.includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.js')) {
          try {
            const content = fs.readFileSync(full, 'utf-8');
            const imports = extractImports(content, full);
            if (!index.has(full)) index.set(full, new Set());
            for (const imp of imports) {
              index.get(full)!.add(imp);
            }
          } catch { /* ignorar */ }
        }
      }
    } catch { /* ignorar */ }
  }

  walk(projectPath);
  return index;
}

function extractImports(content: string, currentFile: string): string[] {
  const imports: string[] = [];
  const importRegex = /(?:import|require)\s*\(?\s*['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const raw = match[1];
    if (raw.startsWith('.') || raw.startsWith('/')) {
      imports.push(path.resolve(path.dirname(currentFile), raw));
    }
  }
  return imports;
}

function serializeDeps(index: Map<string, Set<string>>): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [source, targets] of index.entries()) {
    if (targets.size > 0) {
      result[source] = Array.from(targets);
    }
  }
  return result;
}

function findCycles(index: Map<string, Set<string>>): string[][] {
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const recStack = new Set<string>();
  const pathStack: string[] = [];

  function dfs(node: string) {
    visited.add(node);
    recStack.add(node);
    pathStack.push(node);

    const targets = index.get(node) || [];
    for (const target of targets) {
      if (!visited.has(target)) {
        dfs(target);
      } else if (recStack.has(target)) {
        const cycleStart = pathStack.indexOf(target);
        cycles.push(pathStack.slice(cycleStart));
      }
    }

    pathStack.pop();
    recStack.delete(node);
  }

  for (const node of index.keys()) {
    if (!visited.has(node)) {
      dfs(node);
    }
  }

  return cycles;
}

function analyzeModules(projectPath: string): Record<string, any> {
  const modules: Record<string, any> = {};
  const IGNORE_DIRS = ['node_modules', '.git', '.next', 'dist', 'build', '.angular', 'target', 'bin', 'obj'];

  try {
    const entries = fs.readdirSync(projectPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || IGNORE_DIRS.includes(entry.name)) continue;
      const full = path.join(projectPath, entry.name);
      const hasPackageJson = fs.existsSync(path.join(full, 'package.json'));
      const hasPomXml = fs.existsSync(path.join(full, 'pom.xml'));
      const hasCsproj = fs.readdirSync(full).some(f => f.endsWith('.csproj'));

      let layer = 'unknown';
      const lower = entry.name.toLowerCase();
      if (lower.includes('front') || lower.includes('ui')) layer = 'presentation';
      else if (lower.includes('api') || lower.includes('backend') || lower.includes('service')) layer = 'application';
      else if (lower.includes('domain') || lower.includes('core')) layer = 'domain';
      else if (lower.includes('infra') || lower.includes('persist') || lower.includes('data')) layer = 'infrastructure';

      modules[entry.name] = {
        path: full,
        layer,
        hasPackageJson,
        hasPomXml,
        hasCsproj,
        type: hasPackageJson ? 'frontend_or_api' : hasPomXml ? 'java_module' : hasCsproj ? 'dotnet_module' : 'library',
      };
    }
  } catch { /* ignorar */ }

  return modules;
}

function identifyPatterns(projectPath: string): Record<string, any> {
  const patterns: string[] = [];
  const evidence: string[] = [];

  try {
    const topLevel = fs.readdirSync(projectPath, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name);

    const lower = topLevel.map(n => n.toLowerCase());

    if (lower.some(n => n.includes('front') || n.includes('ui')) &&
        lower.some(n => n.includes('api') || n.includes('backend'))) {
      patterns.push('Capas (frontend + backend)');
      evidence.push('Carpetas separadas para presentación y aplicación');
    }

    if (lower.some(n => n.includes('module') || n.includes('modulo'))) {
      patterns.push('Monolito modular');
      evidence.push('Carpetas con nombre de módulo detectadas');
    }

    const serviceCount = lower.filter(n => n.includes('service') || n.includes('servicio')).length;
    if (serviceCount >= 2) {
      patterns.push('Microservicios');
      evidence.push(`${serviceCount} carpetas de servicio detectadas`);
    }

    if (lower.some(n => n.includes('domain')) && lower.some(n => n.includes('adapter'))) {
      patterns.push('Hexagonal (Puertos y Adaptadores)');
      evidence.push('Carpetas domain y adapter detectadas');
    }

    if (patterns.length === 0) {
      patterns.push('No determinado');
      evidence.push('Estructura no coincide con patrones conocidos');
    }
  } catch { /* ignorar */ }

  return { patterns, evidence };
}

function calculateMetrics(projectPath: string): Record<string, any> {
  let totalFiles = 0;
  let totalLines = 0;
  let totalSize = 0;
  const IGNORE_DIRS = ['node_modules', '.git', '.next', 'dist', 'build', '.angular', 'target', 'bin', 'obj'];
  const CODE_EXTENSIONS = ['.ts', '.js', '.java', '.py', '.cs', '.go', '.rs', '.php'];

  function walk(dir: string) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (IGNORE_DIRS.includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else {
          const ext = path.extname(entry.name);
          if (CODE_EXTENSIONS.includes(ext)) {
            totalFiles++;
            try {
              const content = fs.readFileSync(full, 'utf-8');
              totalLines += content.split('\n').length;
              totalSize += content.length;
            } catch { /* ignorar */ }
          }
        }
      }
    } catch { /* ignorar */ }
  }

  walk(projectPath);

  return {
    totalFiles,
    totalLines,
    totalSizeBytes: totalSize,
    averageLinesPerFile: totalFiles > 0 ? Math.round(totalLines / totalFiles) : 0,
    scannedAt: new Date().toISOString(),
  };
}

const transport = new StdioServerTransport();
server.connect(transport);