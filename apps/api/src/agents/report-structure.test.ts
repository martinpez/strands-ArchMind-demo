import { describe, it, expect } from 'vitest';
import {
  REPORT_SECTIONS,
  LIMITATIONS_TITLE,
  buildLimitationsSection,
  reportStructureInstructions,
} from './report-structure';

const envelope = (tool: string, analyzed: number, discovered: number, limitations: string[] = []) => ({
  tool,
  agent: 'Discovery',
  args: {},
  result: {
    status: analyzed === discovered ? 'complete' : 'partial',
    coverage: {
      files_discovered: discovered,
      files_analyzed: analyzed,
      files_skipped: discovered - analyzed,
      skipped_reasons: discovered > analyzed ? { unsupported_language: discovered - analyzed } : {},
      languages: {},
      excluded_dirs: [],
    },
    limitations,
    data: {},
  },
});

describe('Estructura del informe unificado (7.7)', () => {
  it('define 9 secciones redactadas por el modelo y la 10 reservada para limitaciones', () => {
    expect(REPORT_SECTIONS).toHaveLength(9);
    expect(REPORT_SECTIONS[0]).toBe('1. Resumen ejecutivo');
    expect(REPORT_SECTIONS[8]).toBe('9. Plan de acción');
    expect(LIMITATIONS_TITLE).toBe('10. Limitaciones del análisis');
  });

  it('pide al modelo los encabezados exactos y le indica que no escriba la sección 10', () => {
    const text = reportStructureInstructions();

    for (const section of REPORT_SECTIONS) {
      expect(text).toContain(`## ${section}`);
    }
    expect(text).toContain('No escribas la sección 10');
  });

  it('la sección 10 muestra la cobertura real de cada herramienta', () => {
    const section = buildLimitationsSection([envelope('analyze_dependencies', 60, 194)], []);

    expect(section).toContain(`## ${LIMITATIONS_TITLE}`);
    expect(section).toContain('**analyze_dependencies**: 60 de 194 archivos analizados (omitidos: 134 por unsupported_language)');
  });

  it('incluye las limitaciones y las herramientas con error sin repetir cobertura', () => {
    const section = buildLimitationsSection(
      [
        envelope('analyze_dependencies', 3, 5, ['Solo se analizan imports relativos.']),
        envelope('analyze_dependencies', 9, 9),
      ],
      [{ tool: 'fetch_url', agent: 'Cloud Advisor', args: {}, message: 'HTTP 404' }]
    );

    expect(section.match(/analyze_dependencies/g)?.length).toBe(1);
    expect(section).toContain('- Solo se analizan imports relativos.');
    expect(section).toContain('- fetch_url (Cloud Advisor): HTTP 404');
  });

  it('indica cuando no hubo limitaciones que registrar', () => {
    const section = buildLimitationsSection([], []);

    expect(section).toContain('No se registraron limitaciones de cobertura.');
  });
});
