import { describe, it, expect } from 'vitest';
import { compareDeploymentOptions } from './index';

describe('Pricing Engine', () => {
  const baseInputs = {
    region: 'us-east-1',
    vCPU: 2,
    memoryGB: 4,
    monthlyHours: 730,
    monthlyRequests: 50000,
    replicas: 1,
  };

  it('compara las tres alternativas de despliegue', () => {
    const result = compareDeploymentOptions(baseInputs);

    expect(result.alternatives).toHaveLength(3);
    expect(result.alternatives.map(a => a.alternative)).toEqual([
      'app-runner',
      'ecs-fargate',
      'lambda',
    ]);
  });

  it('cada alternativa tiene desglose de costos positivo', () => {
    const result = compareDeploymentOptions(baseInputs);

    for (const alt of result.alternatives) {
      expect(alt.monthlyCostUSD).toBeGreaterThan(0);
      expect(alt.unitPrices).toBeDefined();
      expect(alt.assumptions.length).toBeGreaterThan(0);
      expect(alt.consultedAt).toBeTruthy();
    }
  });

  it('incluye la base de datos cuando se especifica un motor', () => {
    const result = compareDeploymentOptions({
      ...baseInputs,
      databaseEngine: 'postgresql',
      storageGB: 50,
    });

    expect(result.database).toBeDefined();
    expect(result.database?.service).toContain('RDS');
    expect(result.database?.monthlyCost).toBeGreaterThan(0);
  });

  it('no incluye base de datos cuando el motor es none', () => {
    const result = compareDeploymentOptions({
      ...baseInputs,
      databaseEngine: 'none',
    });

    expect(result.database).toBeUndefined();
  });

  it('Lambda es más barata que Fargate con poca carga', () => {
    const result = compareDeploymentOptions(baseInputs);
    const lambda = result.alternatives.find(a => a.alternative === 'lambda')!;
    const fargate = result.alternatives.find(a => a.alternative === 'ecs-fargate')!;

    expect(lambda.monthlyCostUSD).toBeLessThan(fargate.monthlyCostUSD);
  });

  it('expone supuestos y región en el resultado', () => {
    const result = compareDeploymentOptions(baseInputs);

    expect(result.region).toBe('us-east-1');
    expect(result.assumptions.length).toBeGreaterThan(0);
    expect(result.totalMonthlyCostUSD).toBeGreaterThan(0);
  });
});
