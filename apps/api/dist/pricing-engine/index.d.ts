/**
 * Pricing Engine — Fórmulas deterministas para estimación de costos AWS.
 *
 * IMPORTANTE: Los precios aquí son APROXIMADOS y solo para fines de estimación.
 * No son cotizaciones definitivas de AWS. Los precios reales pueden variar
 * por región, tipo de instancia, compromiso de uso, etc.
 *
 * Región base: us-east-1 (Norte de Virginia)
 * Moneda: USD
 */
export interface PricingInputs {
    /** Región AWS */
    region: string;
    /** Horas de ejecución por mes (default: 730 = 24h * 30.4d) */
    monthlyHours?: number;
    /** vCPU necesarios */
    vCPU?: number;
    /** Memoria en GB */
    memoryGB?: number;
    /** Número de solicitudes por mes */
    monthlyRequests?: number;
    /** Almacenamiento en GB */
    storageGB?: number;
    /** Número de réplicas/instancias */
    replicas?: number;
    /** Motor de base de datos */
    databaseEngine?: 'postgresql' | 'mysql' | 'dynamodb' | 'none';
    /** Horas de base de datos por mes */
    dbMonthlyHours?: number;
    /** Tráfico de red entrante GB/mes */
    networkInGB?: number;
    /** Tráfico de red saliente GB/mes */
    networkOutGB?: number;
}
/**
 * Resultado de estimación de costo para una alternativa de despliegue.
 */
export interface CostEstimate {
    alternative: 'app-runner' | 'ecs-fargate' | 'lambda';
    services: string[];
    assumptions: string[];
    region: string;
    unitPrices: Record<string, number>;
    estimatedConsumption: Record<string, number>;
    monthlyCostUSD: number;
    consultedAt: string;
    breakdown: Record<string, number>;
}
/**
 * Precios unitarios aproximados (us-east-1, on-demand, solo estimación).
 * Fuente: precios públicos de AWS (referencia, no cotización oficial).
 */
declare const UNIT_PRICES: Record<string, number>;
declare const DEFAULT_MONTHLY_HOURS = 730;
/**
 * Compara las tres alternativas de despliegue AWS.
 * Solo incluye alternativas compatibles con la arquitectura detectada.
 */
export declare function compareDeploymentOptions(inputs: PricingInputs): {
    region: string;
    consultedAt: string;
    alternatives: CostEstimate[];
    database?: {
        service: string;
        monthlyCost: number;
        breakdown: Record<string, number>;
    };
    totalMonthlyCostUSD: number;
    assumptions: string[];
};
export { UNIT_PRICES, DEFAULT_MONTHLY_HOURS };
