import { describe, it, expect } from 'vitest';
import {
  ARCHITECTURE_RULES,
  CLOUD_ADVISOR_RULES,
  DISCOVERY_RULES,
  QUALITY_RULES,
  SUPERVISOR_RULES,
  rulesBlock,
} from './reasoning-rules';

const all = { DISCOVERY_RULES, ARCHITECTURE_RULES, QUALITY_RULES, CLOUD_ADVISOR_RULES, SUPERVISOR_RULES };

describe('Reglas de razonamiento por agente', () => {
  it.each(Object.entries(all))('%s exige tratar resultados vacíos como información insuficiente', (_name, rules) => {
    expect(rules.join('\n')).toContain('información insuficiente');
  });

  it.each(Object.entries(all))('%s prohíbe convertir volumen de código en riesgo', (_name, rules) => {
    expect(rules.join('\n')).toContain('volumen de código');
  });

  it('Discovery no emite recomendaciones y excluye archivos generados', () => {
    const text = DISCOVERY_RULES.join('\n');
    expect(text).toContain('No emitas recomendaciones');
    expect(text).toContain('archivos generados');
  });

  it('Architecture distingue monorepo de monolito y no recomienda microservicios por defecto', () => {
    const text = ARCHITECTURE_RULES.join('\n');
    expect(text).toContain('monorepo con monolito');
    expect(text).toContain('No recomiendes microservicios');
    expect(text).toContain('condiciones en las que sería conveniente');
  });

  it('Quality no inventa métricas ni declara riesgos críticos sin evidencia', () => {
    const text = QUALITY_RULES.join('\n');
    expect(text).toContain('No inventes métricas');
    expect(text).toContain('No declares riesgos críticos sin evidencia');
  });

  it('Cloud Advisor no inventa precios y expone supuestos y fecha de consulta', () => {
    const text = CLOUD_ADVISOR_RULES.join('\n');
    expect(text).toContain('No inventes precios');
    expect(text).toContain('fecha de consulta');
    expect(text).toContain('Separa costos calculados de costos estimados');
  });

  it('Cloud Advisor no recomienda App Runner para nuevos despliegues y cita la fuente', () => {
    const block = rulesBlock(CLOUD_ADVISOR_RULES);

    expect(block).toContain('App Runner ya no acepta clientes nuevos');
    expect(block).toContain('https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html');
    expect(block).toContain('ECS Express Mode');
  });

  it('Supervisor consolida sin inventar afirmaciones y conserva el estado de los hallazgos', () => {
    const text = SUPERVISOR_RULES.join('\n');
    expect(text).toContain('no inventes afirmaciones nuevas');
    expect(text).toContain('conserva su estado');
  });

  it('rulesBlock produce una lista numerada de reglas con encabezado', () => {
    const block = rulesBlock(['primera', 'segunda']);
    expect(block.startsWith('REGLAS OBLIGATORIAS:')).toBe(true);
    expect(block).toContain('- primera');
    expect(block).toContain('- segunda');
  });
});
