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

import { Coverage, isEnvelope } from '../analysis/analyzers';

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

const CONFIDENCE = { fact: 0.9, insufficient: 0.9, inference: 0.5 };

/** Primera observación de cada herramienta dentro del análisis. */
type Observations = Map<string, ToolObservation>;

function evidenceFrom(obs: ToolObservation | undefined, details: string): FindingEvidence[] {
  return obs ? [{ tool: obs.tool, details }] : [];
}

/** Dato útil de una observación: el campo `data` si viene con sobre de cobertura, o el resultado tal cual. */
function dataOf(obs: ToolObservation | undefined): unknown {
  if (!obs) return undefined;
  return isEnvelope(obs.result) ? obs.result.data : obs.result;
}

function coverageOf(obs: ToolObservation | undefined): Coverage | undefined {
  return obs && isEnvelope(obs.result) ? obs.result.coverage : undefined;
}

function limitationsOf(obs: ToolObservation | undefined): string[] {
  return obs && isEnvelope(obs.result) ? obs.result.limitations : [];
}

function isModuleEnvelope(value: unknown): value is { modules: Record<string, unknown> } {
  return !!value && typeof value === 'object' && 'modules' in value;
}

function insufficient(
  id: string,
  title: string,
  category: string,
  description: string,
  obs: ToolObservation | undefined,
  known: string[],
  unknown: string[],
  recommendation: string
): ArchitectureFinding {
  return {
    id,
    title,
    category,
    kind: 'fact',
    status: 'insufficient_data',
    severity: 'informational',
    description,
    evidence: evidenceFrom(obs, description),
    known,
    unknown,
    recommendation,
    confidence: CONFIDENCE.insufficient,
  };
}

/** Grafo de dependencias: mapa archivo → lista de dependencias. */
function graphStats(result: unknown): { files: number; edges: number } {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return { files: 0, edges: 0 };

  let files = 0;
  let edges = 0;
  for (const deps of Object.values(result as Record<string, unknown>)) {
    if (Array.isArray(deps) && deps.length > 0) {
      files++;
      edges += deps.length;
    }
  }
  return { files, edges };
}

type Rule = (obs: Observations) => ArchitectureFinding[];

const rules: Rule[] = [
  // Lenguajes y bases de datos del escáner
  (obs) => {
    const scan = obs.get('scan_project');
    const scanData = dataOf(scan);
    if (!scan || !scanData || typeof scanData !== 'object') return [];
    const data = scanData as { languages?: string[]; databases?: string[]; languageSource?: string };
    const findings: ArchitectureFinding[] = [];

    const languages = data.languages ?? [];
    if (languages.length > 0 && data.languageSource === 'file_extension') {
      findings.push({
        id: 'languages-inferred',
        title: 'Lenguajes inferidos por extensiones',
        category: 'inventario',
        kind: 'inference',
        status: 'potential',
        severity: 'informational',
        description: `Sin manifiestos de proyecto, los lenguajes se infieren de las extensiones de archivo: ${languages.join(', ')}.`,
        evidence: evidenceFrom(scan, `languages=${languages.join(', ')}, origen=extensiones`),
        known: languages,
        unknown: ['Versión, framework y dependencias: no hay manifiestos que las declaren'],
        confidence: CONFIDENCE.inference,
      });
    } else if (languages.length > 0) {
      findings.push({
        id: 'languages-detected',
        title: 'Lenguajes detectados',
        category: 'inventario',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `Lenguajes detectados: ${languages.join(', ')}.`,
        evidence: evidenceFrom(scan, `languages=${languages.join(', ')}`),
        known: languages,
        unknown: [],
        confidence: CONFIDENCE.fact,
      });
    } else {
      findings.push(
        insufficient(
          'languages-not-detected',
          'Lenguajes no detectados',
          'inventario',
          'El escáner no identificó lenguajes en el proyecto.',
          scan,
          [],
          ['Lenguajes del proyecto'],
          'Revisar la cobertura del escáner antes de sacar conclusiones tecnológicas.'
        )
      );
    }

    const databases = data.databases ?? [];
    if (databases.length > 0) {
      findings.push({
        id: 'databases-detected',
        title: 'Bases de datos detectadas',
        category: 'inventario',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `Bases de datos detectadas: ${databases.join(', ')}.`,
        evidence: evidenceFrom(scan, `databases=${databases.join(', ')}`),
        known: databases,
        unknown: [],
        confidence: CONFIDENCE.fact,
      });
    } else {
      findings.push(
        insufficient(
          'databases-not-detected',
          'Base de datos no detectada',
          'inventario',
          'El escáner no encontró configuración de base de datos. Esto no prueba que el proyecto no use una.',
          scan,
          ['El escáner no encontró configuración de base de datos'],
          ['Si el proyecto usa una base de datos y dónde está configurada'],
          'Confirmar manualmente el almacenamiento de datos del proyecto.'
        )
      );
    }

    return findings;
  },

  // Dependencias internas: un resultado vacío no significa que no existan
  (obs) => {
    const deps = obs.get('analyze_dependencies');
    if (!deps) return [];
    const { files, edges } = graphStats(dataOf(deps));
    const cov = coverageOf(deps);

    if (edges === 0 && cov && cov.files_analyzed > 0) {
      // El análisis tuvo alcance (TypeScript/JavaScript) y no encontró relaciones:
      // es un hecho confirmado dentro del alcance, no una ausencia total.
      return [
        {
          id: 'internal-dependencies-observed',
          title: 'Grafo de dependencias internas',
          category: 'acoplamiento',
          kind: 'fact',
          status: 'confirmed',
          severity: 'informational',
          description: `Se observaron 0 relaciones entre los ${cov.files_analyzed} archivos analizados.`,
          evidence: evidenceFrom(deps, `archivos_con_dependencias=0, relaciones=0, analizados=${cov.files_analyzed}`),
          known: [`0 relaciones entre ${cov.files_analyzed} archivos analizados`],
          unknown: [...limitationsOf(deps)],
          confidence: CONFIDENCE.fact,
        },
      ];
    }

    if (edges === 0) {
      const known = ['La herramienta no devolvió relaciones'];
      if (cov) known.push(`${cov.files_analyzed} de ${cov.files_discovered} archivos de código analizados`);
      return [
        insufficient(
          'internal-dependencies-undetermined',
          'Dependencias internas no determinadas',
          'acoplamiento',
          'El análisis de dependencias no devolvió relaciones entre archivos.',
          deps,
          known,
          [
            'Si existen dependencias entre módulos',
            'Si el analizador soporta los lenguajes del proyecto',
            'Si existen dependencias circulares fuera del alcance analizado',
            ...limitationsOf(deps),
          ],
          'Ampliar el análisis de imports para los lenguajes detectados y verificar la cobertura del analizador.'
        ),
      ];
    }

    return [
      {
        id: 'internal-dependencies-observed',
        title: 'Grafo de dependencias internas',
        category: 'acoplamiento',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `Se observaron ${edges} relaciones entre ${files} archivos. El grado de acoplamiento requiere interpretación adicional.`,
        evidence: evidenceFrom(deps, `archivos_con_dependencias=${files}, relaciones=${edges}`),
        known: [`${edges} relaciones entre ${files} archivos`],
        unknown: ['Si las relaciones cruzan capas o módulos de forma problemática'],
        confidence: CONFIDENCE.fact,
      },
    ];
  },

  // Ciclos: solo tienen sentido si hay grafo
  (obs) => {
    const cycles = obs.get('detect_circular_dependencies');
    if (!cycles) return [];
    const graph = obs.get('analyze_dependencies');
    const { edges } = graphStats(dataOf(graph));
    const data = dataOf(cycles) as { cycles?: unknown[]; count?: number } | undefined;
    const count = data?.count ?? data?.cycles?.length ?? 0;

    if (count > 0) {
      return [
        {
          id: 'circular-dependencies-found',
          title: 'Dependencias circulares',
          category: 'acoplamiento',
          kind: 'fact',
          status: 'confirmed',
          severity: 'medium',
          description: `Se detectaron ${count} ciclo(s) de dependencias.`,
          evidence: evidenceFrom(cycles, `ciclos=${count}`),
          known: [`${count} ciclo(s) en el grafo analizado`],
          unknown: ['Si los ciclos afectan el comportamiento en producción'],
          recommendation: 'Revisar los ciclos listados y decidir cuál dependencia romper.',
          confidence: CONFIDENCE.fact,
        },
      ];
    }

    const scope = coverageOf(graph) || coverageOf(cycles);
    if (edges === 0 && !(scope && scope.files_analyzed > 0)) {
      return [
        insufficient(
          'circular-dependencies-unverified',
          'Ciclos no verificables',
          'acoplamiento',
          'No hay grafo de dependencias, así que el resultado "0 ciclos" no es concluyente.',
          cycles,
          [],
          ['Si existen dependencias circulares'],
          'Completar el análisis de dependencias antes de evaluar ciclos.'
        ),
      ];
    }

    return [
      {
        id: 'circular-dependencies-none',
        title: 'Sin dependencias circulares en el grafo analizado',
        category: 'acoplamiento',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: 'No se encontraron ciclos en el grafo de dependencias analizado.',
        evidence: evidenceFrom(cycles, 'ciclos=0'),
        known: ['No hay ciclos en el grafo analizado'],
        unknown: ['Ciclos fuera de los lenguajes o archivos que el analizador cubre'],
        confidence: CONFIDENCE.fact,
      },
    ];
  },

  // Patrones arquitectónicos: confirmados vs. inferidos
  (obs) => {
    const patterns = obs.get('identify_architecture_patterns');
    if (!patterns) return [];
    const data = dataOf(patterns) as {
      patterns?: string[]; confirmed?: string[]; inferred?: string[]; classification?: string;
    };
    const confirmed = (data?.confirmed ?? []).filter((p) => p && p !== 'No determinado');
    const inferred = (data?.inferred ?? []).filter((p) => p && p !== 'No determinado');
    const all = [...confirmed, ...inferred];

    if (all.length === 0) {
      return [
        insufficient(
          'architecture-pattern-undetermined',
          'Patrón arquitectónico no determinado',
          'arquitectura',
          'La estructura del proyecto no coincide con los patrones que el analizador reconoce.',
          patterns,
          ['El analizador no reconoció un patrón'],
          ['El patrón real del proyecto', 'Si el proyecto sigue una convención no reconocida por el analizador'],
          'Documentar la arquitectura intencionada del proyecto para contrastarla con la observada.'
        ),
      ];
    }

    const findings: ArchitectureFinding[] = [];

    if (confirmed.length > 0) {
      findings.push({
        id: 'architecture-pattern-confirmed',
        title: `Patrón confirmado: ${confirmed.join(', ')}`,
        category: 'arquitectura',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `El analizador confirmó los patrones con la estructura de carpetas y el grafo de imports: ${confirmed.join(', ')}.`,
        evidence: evidenceFrom(patterns, `confirmados=${confirmed.join(', ')}`),
        known: confirmed,
        unknown: ['Si el equipo sigue estos patrones de forma intencional y consistente'],
        confidence: CONFIDENCE.fact,
      });
    }

    if (inferred.length > 0) {
      findings.push({
        id: 'architecture-pattern-inferred',
        title: `Patrón inferido: ${inferred.join(', ')}`,
        category: 'arquitectura',
        kind: 'inference',
        status: 'potential',
        severity: 'informational',
        description: `El analizador asocia la estructura con: ${inferred.join(', ')}. Es una inferencia, no una confirmación.`,
        evidence: evidenceFrom(patterns, `inferidos=${inferred.join(', ')}`),
        known: inferred,
        unknown: ['Si el equipo sigue este patrón de forma intencional'],
        confidence: CONFIDENCE.inference,
      });
    }

    return findings;
  },

  // Volumen: se informa, nunca se convierte en riesgo
  (obs) => {
    const metrics = obs.get('calculate_code_metrics');
    const metricsData = dataOf(metrics);
    if (!metrics || !metricsData || typeof metricsData !== 'object') return [];
    const data = metricsData as { totalFiles?: number; totalLines?: number };
    if (data.totalFiles === undefined || data.totalLines === undefined) return [];

    return [
      {
        id: 'code-volume',
        title: 'Volumen de código',
        category: 'calidad',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `${data.totalFiles} archivos y ${data.totalLines} líneas. El volumen no indica deuda técnica por sí mismo.`,
        evidence: evidenceFrom(metrics, `archivos=${data.totalFiles}, lineas=${data.totalLines}`),
        known: [`${data.totalFiles} archivos`, `${data.totalLines} líneas`],
        unknown: ['Calidad interna del código', 'Si el conteo cubre todos los archivos del proyecto'],
        confidence: CONFIDENCE.fact,
      },
    ];
  },

  // Capas de los módulos
  (obs) => {
    const structure = obs.get('analyze_module_structure');
    const structureData = dataOf(structure) as { modules?: Record<string, unknown> } | Record<string, unknown> | undefined;
    if (!structure || !structureData || typeof structureData !== 'object') return [];

    const moduleMap = (isModuleEnvelope(structureData) ? structureData.modules : structureData) as Record<string, unknown>;
    const modules = Object.values(moduleMap).filter(
      (m): m is { layer?: string } => !!m && typeof m === 'object'
    );
    const total = modules.length;
    const unknown = modules.filter((m) => !m.layer || m.layer === 'unknown').length;

    if (total === 0) {
      return [
        insufficient(
          'module-structure-undetermined',
          'Estructura de módulos no determinada',
          'arquitectura',
          'El análisis de módulos no devolvió carpetas.',
          structure,
          [],
          ['La organización interna del proyecto'],
          'Revisar la cobertura del análisis de módulos.'
        ),
      ];
    }

    if (unknown === total) {
      return [
        insufficient(
          'layers-unidentified',
          'Capas no identificadas',
          'arquitectura',
          `Ninguno de los ${total} módulos tiene una capa identificada.`,
          structure,
          [`${total} módulos sin capa identificada`],
          ['Si los módulos corresponden a capas arquitectónicas'],
          'Documentar las capas previstas para contrastarlas con la estructura observada.'
        ),
      ];
    }

    return [
      {
        id: 'layers-identified',
        title: 'Capas identificadas',
        category: 'arquitectura',
        kind: 'fact',
        status: 'confirmed',
        severity: 'informational',
        description: `Se identificó una capa en ${total - unknown} de ${total} módulos.`,
        evidence: evidenceFrom(structure, `modulos_con_capa=${total - unknown}/${total}`),
        known: [`${total - unknown} de ${total} módulos con capa`],
        unknown: unknown > 0 ? [`La capa de ${unknown} módulo(s)`] : [],
        confidence: CONFIDENCE.fact,
      },
    ];
  },
];

/** Garantiza las reglas generales sobre cualquier hallazgo producido. */
function normalize(finding: ArchitectureFinding): ArchitectureFinding {
  if (finding.status === 'insufficient_data') {
    return { ...finding, severity: 'informational' };
  }
  return finding;
}

/** Texto compacto de los hallazgos para que un agente los consolide sin reinterpretarlos. */
export function formatFindingsForPrompt(findings: ArchitectureFinding[]): string {
  if (findings.length === 0) return 'No hay hallazgos verificados.';

  return findings
    .map((f) => {
      const unknown = f.unknown.length > 0 ? ` | no sabemos: ${f.unknown.join('; ')}` : '';
      const tools = f.evidence.map((e) => e.tool).join(', ') || 'sin herramienta';
      return `- [${f.status} · ${f.severity}] ${f.title}: ${f.description} (evidencia: ${tools})${unknown}`;
    })
    .join('\n');
}

/**
 * Construye hallazgos y registro técnico a partir de las observaciones de un análisis.
 * Se usa la primera observación de cada herramienta.
 */
export function buildFindings(observations: ToolObservation[], failures: ToolFailure[]): EvidenceOutput {
  const byTool: Observations = new Map();
  for (const obs of observations) {
    if (!byTool.has(obs.tool)) byTool.set(obs.tool, obs);
  }

  const findings = rules.flatMap((rule) => rule(byTool)).map(normalize);

  return { findings, technicalLog: failures };
}
