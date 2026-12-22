import { describe, it, expect } from 'vitest';
import { buildFindings, formatFindingsForPrompt, ToolObservation } from './findings-engine';

const obs = (tool: string, result: unknown): ToolObservation => ({
  tool,
  agent: 'Discovery',
  args: { projectPath: '/proyecto' },
  result,
});

const byId = (findings: { id: string }[], id: string) => findings.find((f) => f.id === id);

describe('Evidence & Findings Engine', () => {
  it('trata analyze_dependencies vacío como información insuficiente, no como ausencia de dependencias', () => {
    const { findings } = buildFindings([obs('analyze_dependencies', {})], []);

    const finding = byId(findings, 'internal-dependencies-undetermined');
    expect(finding).toBeDefined();
    expect(finding!.status).toBe('insufficient_data');
    expect(finding!.severity).toBe('informational');
    expect(finding!.unknown.length).toBeGreaterThan(0);
    expect(byId(findings, 'internal-dependencies-observed')).toBeUndefined();
  });

  it('no concluye "0 ciclos" cuando no hay grafo de dependencias', () => {
    const { findings } = buildFindings(
      [obs('analyze_dependencies', {}), obs('detect_circular_dependencies', { cycles: [], count: 0 })],
      []
    );

    expect(byId(findings, 'circular-dependencies-unverified')?.status).toBe('insufficient_data');
    expect(byId(findings, 'circular-dependencies-none')).toBeUndefined();
  });

  it('confirma la ausencia de ciclos solo si hay grafo', () => {
    const graph = { 'src/app.ts': ['src/user.ts'], 'src/user.ts': [] };
    const { findings } = buildFindings(
      [obs('analyze_dependencies', graph), obs('detect_circular_dependencies', { cycles: [], count: 0 })],
      []
    );

    const finding = byId(findings, 'circular-dependencies-none');
    expect(finding?.status).toBe('confirmed');
    expect(finding?.severity).toBe('informational');
  });

  it('marca ciclos encontrados como confirmados con severidad media', () => {
    const graph = { 'a.ts': ['b.ts'], 'b.ts': ['a.ts'] };
    const { findings } = buildFindings(
      [
        obs('analyze_dependencies', graph),
        obs('detect_circular_dependencies', { cycles: [['a.ts', 'b.ts', 'a.ts']], count: 1 }),
      ],
      []
    );

    const finding = byId(findings, 'circular-dependencies-found');
    expect(finding?.status).toBe('confirmed');
    expect(finding?.severity).toBe('medium');
  });

  it('informa el volumen de código sin convertirlo en riesgo', () => {
    const { findings } = buildFindings(
      [obs('calculate_code_metrics', { totalFiles: 481, totalLines: 150000, totalSizeBytes: 5100000 })],
      []
    );

    const finding = byId(findings, 'code-volume');
    expect(finding?.severity).toBe('informational');
    expect(finding?.description).toContain('no indica deuda técnica');
  });

  it('separa los errores de herramientas del diagnóstico', () => {
    const failure = {
      tool: 'fetch_url',
      agent: 'Arquitectura',
      args: { url: 'file:///proyecto/package.json' },
      message: 'La URL debe empezar con http:// o https://',
    };
    const { findings, technicalLog } = buildFindings([], [failure]);

    expect(findings).toHaveLength(0);
    expect(technicalLog).toEqual([failure]);
  });

  it('trata la falta de patrones reconocidos como información insuficiente', () => {
    const { findings } = buildFindings([obs('identify_architecture_patterns', { patterns: ['No determinado'] })], []);

    expect(byId(findings, 'architecture-pattern-undetermined')?.status).toBe('insufficient_data');
  });

  it('marca un patrón reconocido como inferencia potencial con confianza 0.5', () => {
    const { findings } = buildFindings(
      [obs('identify_architecture_patterns', {
        patterns: ['Monolito modular'],
        confirmed: [],
        inferred: ['Monolito modular'],
        classification: 'inferred' as const,
      })],
      []
    );

    const finding = byId(findings, 'architecture-pattern-inferred');
    expect(finding?.kind).toBe('inference');
    expect(finding?.status).toBe('potential');
    expect(finding?.confidence).toBe(0.5);
  });

  it('no declara la base de datos como ausente cuando el escáner no la encuentra', () => {
    const { findings } = buildFindings(
      [obs('scan_project', { name: 'app', languages: ['Java'], databases: [] })],
      []
    );

    const finding = byId(findings, 'databases-not-detected');
    expect(finding?.status).toBe('insufficient_data');
    expect(finding?.description).toContain('no prueba que el proyecto no use una');
  });

  it('confirma los patrones arquitectónicos confirmados y trata los inferidos como potenciales', () => {
    const envelope = {
      patterns: ['Capas MVC (presentación → servicios → datos)', 'Hexagonal (Puertos y Adaptadores)'],
      confirmed: ['Capas MVC (presentación → servicios → datos)', 'Hexagonal (Puertos y Adaptadores)'],
      inferred: [],
      evidence: [],
      classification: 'confirmed' as const,
    };
    const { findings } = buildFindings([obs('identify_architecture_patterns', envelope)], []);
    const confirmed = byId(findings, 'architecture-pattern-confirmed');
    const inferred = byId(findings, 'architecture-pattern-inferred');

    expect(confirmed?.status).toBe('confirmed');
    expect(confirmed?.kind).toBe('fact');
    expect(confirmed?.confidence).toBe(0.9);
    expect(confirmed?.known).toEqual(['Capas MVC (presentación → servicios → datos)', 'Hexagonal (Puertos y Adaptadores)']);
    expect(inferred).toBeUndefined();
  });

  it('trata los patrones inferidos como potenciales con confianza 0.5', () => {
    const envelope = {
      patterns: ['Monolito modular'],
      confirmed: [],
      inferred: ['Monolito modular'],
      evidence: [],
      classification: 'inferred' as const,
    };
    const { findings } = buildFindings([obs('identify_architecture_patterns', envelope)], []);
    const inferred = byId(findings, 'architecture-pattern-inferred');

    expect(inferred?.status).toBe('potential');
    expect(inferred?.kind).toBe('inference');
    expect(inferred?.confidence).toBe(0.5);
    expect(byId(findings, 'architecture-pattern-confirmed')).toBeUndefined();
  });

  it('mantiene ambos hallazgos cuando hay confirmados e inferidos', () => {
    const envelope = {
      patterns: ['Capas MVC (presentación → servicios → datos)', 'Monolito modular'],
      confirmed: ['Capas MVC (presentación → servicios → datos)'],
      inferred: ['Monolito modular'],
      evidence: [],
      classification: 'mixed' as const,
    };
    const { findings } = buildFindings([obs('identify_architecture_patterns', envelope)], []);
    expect(byId(findings, 'architecture-pattern-confirmed')?.status).toBe('confirmed');
    expect(byId(findings, 'architecture-pattern-inferred')?.status).toBe('potential');
  });

  it('formatea los hallazgos con estado, evidencia y lo que no se sabe para el Supervisor', () => {
    const { findings } = buildFindings([obs('analyze_dependencies', {})], []);
    const text = formatFindingsForPrompt(findings);

    expect(text).toContain('[insufficient_data · informational] Dependencias internas no determinadas');
    expect(text).toContain('evidencia: analyze_dependencies');
    expect(text).toContain('no sabemos:');
  });

  it('indica cuando no hay hallazgos verificados', () => {
    expect(formatFindingsForPrompt([])).toBe('No hay hallazgos verificados.');
  });

  it('confirma 0 relaciones cuando el análisis tuvo alcance (archivos analizados > 0)', () => {
    const envelope = {
      status: 'partial' as const,
      coverage: {
        files_discovered: 5,
        files_analyzed: 3,
        files_skipped: 2,
        skipped_reasons: { unsupported_language: 2 },
        languages: { TypeScript: 3 },
        excluded_dirs: [],
      },
      limitations: ['Solo se analizan imports relativos de TypeScript y JavaScript.'],
      data: {},
    };
    const { findings } = buildFindings([obs('analyze_dependencies', envelope)], []);
    const finding = byId(findings, 'internal-dependencies-observed');

    expect(finding?.status).toBe('confirmed');
    expect(finding?.known[0]).toContain('0 relaciones entre 3 archivos analizados');
    expect(byId(findings, 'internal-dependencies-undetermined')).toBeUndefined();
  });

  it('confirma "sin ciclos" cuando el grafo tuvo alcance aunque no haya relaciones', () => {
    const envelope = {
      status: 'partial' as const,
      coverage: {
        files_discovered: 5,
        files_analyzed: 3,
        files_skipped: 2,
        skipped_reasons: { unsupported_language: 2 },
        languages: { TypeScript: 3 },
        excluded_dirs: [],
      },
      limitations: ['Solo se analizan imports relativos de TypeScript y JavaScript.'],
      data: {},
    };
    const { findings } = buildFindings(
      [obs('detect_circular_dependencies', envelope), obs('analyze_dependencies', envelope)],
      []
    );

    const finding = byId(findings, 'circular-dependencies-none');
    expect(finding?.status).toBe('confirmed');
    expect(finding?.known[0]).toContain('No hay ciclos en el grafo analizado');
    expect(byId(findings, 'circular-dependencies-unverified')).toBeUndefined();
  });

  it('marca los lenguajes inferidos por extensiones como potenciales, no confirmados', () => {
    const { findings } = buildFindings(
      [obs('scan_project', { languages: ['JavaScript'], databases: [], languageSource: 'file_extension' })],
      []
    );

    const finding = byId(findings, 'languages-inferred');
    expect(finding?.status).toBe('potential');
    expect(finding?.kind).toBe('inference');
    expect(finding?.confidence).toBe(0.5);
    expect(byId(findings, 'languages-detected')).toBeUndefined();
  });

  it('confirma los lenguajes cuando vienen de manifiestos', () => {
    const { findings } = buildFindings(
      [obs('scan_project', { languages: ['TypeScript'], databases: [], languageSource: 'manifest' })],
      []
    );

    expect(byId(findings, 'languages-detected')?.status).toBe('confirmed');
    expect(byId(findings, 'languages-inferred')).toBeUndefined();
  });

  it('nunca asigna severidad mayor a informativa a un hallazgo insuficiente', () => {
    const { findings } = buildFindings(
      [
        obs('scan_project', { languages: [], databases: [] }),
        obs('analyze_dependencies', {}),
        obs('analyze_module_structure', { app: { layer: 'unknown' }, lib: { layer: 'unknown' } }),
        obs('identify_architecture_patterns', { patterns: ['No determinado'] }),
      ],
      []
    );

    const insufficientFindings = findings.filter((f) => f.status === 'insufficient_data');
    expect(insufficientFindings.length).toBeGreaterThan(0);
    for (const finding of insufficientFindings) {
      expect(finding.severity).toBe('informational');
    }
  });
});
