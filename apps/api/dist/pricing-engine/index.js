"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_MONTHLY_HOURS = exports.UNIT_PRICES = void 0;
exports.compareDeploymentOptions = compareDeploymentOptions;
/**
 * Precios unitarios aproximados (us-east-1, on-demand, solo estimación).
 * Fuente: precios públicos de AWS (referencia, no cotización oficial).
 */
const UNIT_PRICES = {
    // App Runner
    'app-runner-vcpu-per-hour': 0.0064,
    'app-runner-memory-per-gb-hour': 0.0034,
    'app-runner-request-per-million': 0.004,
    // ECS Fargate
    'fargate-vcpu-per-hour': 0.04048,
    'fargate-memory-per-gb-hour': 0.004445,
    // Lambda
    'lambda-per-gb-second': 0.0000166667,
    'lambda-requests-per-million': 0.20,
    // RDS
    'rds-db-t3-micro-per-hour': 0.017,
    'rds-storage-per-gb-month': 0.115,
    // DynamoDB
    'dynamodb-write-per-million': 1.25,
    'dynamodb-read-per-million': 0.25,
    'dynamodb-storage-per-gb-month': 0.25,
    // S3
    's3-storage-per-gb-month': 0.023,
    // CloudWatch
    'cloudwatch-logs-per-gb': 0.50,
};
exports.UNIT_PRICES = UNIT_PRICES;
const DEFAULT_MONTHLY_HOURS = 730;
exports.DEFAULT_MONTHLY_HOURS = DEFAULT_MONTHLY_HOURS;
/**
 * Estima el costo de AWS App Runner.
 */
function estimateAppRunner(inputs) {
    const hours = inputs.monthlyHours ?? DEFAULT_MONTHLY_HOURS;
    const vCPU = inputs.vCPU ?? 1;
    const memoryGB = inputs.memoryGB ?? 1;
    const replicas = inputs.replicas ?? 1;
    const monthlyRequests = inputs.monthlyRequests ?? 100000;
    const vcpuPrice = UNIT_PRICES['app-runner-vcpu-per-hour'];
    const memoryPrice = UNIT_PRICES['app-runner-memory-per-gb-hour'];
    const requestPrice = UNIT_PRICES['app-runner-request-per-million'];
    const vcpuCost = vCPU * hours * vcpuPrice * replicas;
    const memoryCost = memoryGB * hours * memoryPrice * replicas;
    const requestCost = (monthlyRequests / 1_000_000) * requestPrice;
    const monthlyCost = vcpuCost + memoryCost + requestCost;
    return {
        alternative: 'app-runner',
        services: ['AWS App Runner', 'Amazon CloudWatch Logs'],
        assumptions: [
            `vCPU: ${vCPU}`,
            `Memoria: ${memoryGB} GB`,
            `Réplicas: ${replicas}`,
            `Horas/mes: ${hours}`,
            `Solicitudes/mes: ${monthlyRequests}`,
            'Arquitectura contenerizada sin administración de servidores',
            'Escalado automático basado en solicitudes',
        ],
        region: inputs.region,
        unitPrices: {
            'vCPU/hora': vcpuPrice,
            'Memoria/GB-hora': memoryPrice,
            'Solicitudes/millon': requestPrice,
        },
        estimatedConsumption: {
            'vCPU-horas': vCPU * hours * replicas,
            'Memoria-GB-horas': memoryGB * hours * replicas,
            'Solicitudes': monthlyRequests,
        },
        monthlyCostUSD: Math.round(monthlyCost * 100) / 100,
        consultedAt: new Date().toISOString(),
        breakdown: {
            compute: Math.round(vcpuCost * 100) / 100,
            memory: Math.round(memoryCost * 100) / 100,
            requests: Math.round(requestCost * 100) / 100,
        },
    };
}
/**
 * Estima el costo de Amazon ECS con Fargate.
 */
function estimateECSFargate(inputs) {
    const hours = inputs.monthlyHours ?? DEFAULT_MONTHLY_HOURS;
    const vCPU = inputs.vCPU ?? 1;
    const memoryGB = inputs.memoryGB ?? 1;
    const replicas = inputs.replicas ?? 1;
    const vcpuPrice = UNIT_PRICES['fargate-vcpu-per-hour'];
    const memoryPrice = UNIT_PRICES['fargate-memory-per-gb-hour'];
    const vcpuCost = vCPU * hours * vcpuPrice * replicas;
    const memoryCost = memoryGB * hours * memoryPrice * replicas;
    const monthlyCost = vcpuCost + memoryCost;
    return {
        alternative: 'ecs-fargate',
        services: ['Amazon ECS', 'AWS Fargate', 'Amazon CloudWatch Logs'],
        assumptions: [
            `vCPU: ${vCPU}`,
            `Memoria: ${memoryGB} GB`,
            `Tareas/réplicas: ${replicas}`,
            `Horas/mes: ${hours}`,
            'Mayor control sobre servicios contenerizados',
            'Escalado manual o mediante Application Auto Scaling',
        ],
        region: inputs.region,
        unitPrices: {
            'vCPU/hora': vcpuPrice,
            'Memoria/GB-hora': memoryPrice,
        },
        estimatedConsumption: {
            'vCPU-horas': vCPU * hours * replicas,
            'Memoria-GB-horas': memoryGB * hours * replicas,
        },
        monthlyCostUSD: Math.round(monthlyCost * 100) / 100,
        consultedAt: new Date().toISOString(),
        breakdown: {
            compute: Math.round(vcpuCost * 100) / 100,
            memory: Math.round(memoryCost * 100) / 100,
        },
    };
}
/**
 * Estima el costo de AWS Lambda.
 */
function estimateLambda(inputs) {
    const hours = inputs.monthlyHours ?? DEFAULT_MONTHLY_HOURS;
    const memoryGB = inputs.memoryGB ?? 0.5;
    const monthlyRequests = inputs.monthlyRequests ?? 100000;
    const avgDurationMs = 500; // Duración promedio asumida en ms
    const durationSeconds = (avgDurationMs / 1000) * monthlyRequests;
    const gbSeconds = durationSeconds * memoryGB;
    const durationPrice = UNIT_PRICES['lambda-per-gb-second'];
    const requestPrice = UNIT_PRICES['lambda-requests-per-million'];
    const durationCost = gbSeconds * durationPrice;
    const requestCost = (monthlyRequests / 1_000_000) * requestPrice;
    const monthlyCost = durationCost + requestCost;
    return {
        alternative: 'lambda',
        services: ['AWS Lambda', 'Amazon CloudWatch Logs'],
        assumptions: [
            `Memoria: ${memoryGB} GB`,
            `Solicitudes/mes: ${monthlyRequests}`,
            `Duración promedio: ${avgDurationMs} ms`,
            'Ejecución basada en eventos (serverless)',
            'Pago solo por uso real, sin servidores siempre encendidos',
        ],
        region: inputs.region,
        unitPrices: {
            'GB-segundo': durationPrice,
            'Solicitudes/millon': requestPrice,
        },
        estimatedConsumption: {
            'GB-segundos': Math.round(gbSeconds * 100) / 100,
            'Solicitudes': monthlyRequests,
        },
        monthlyCostUSD: Math.round(monthlyCost * 100) / 100,
        consultedAt: new Date().toISOString(),
        breakdown: {
            duration: Math.round(durationCost * 100) / 100,
            requests: Math.round(requestCost * 100) / 100,
        },
    };
}
/**
 * Estima el costo de base de datos.
 */
function estimateDatabase(inputs) {
    if (!inputs.databaseEngine || inputs.databaseEngine === 'none')
        return undefined;
    const hours = inputs.dbMonthlyHours ?? DEFAULT_MONTHLY_HOURS;
    const storageGB = inputs.storageGB ?? 20;
    if (inputs.databaseEngine === 'dynamodb') {
        const writeRequests = inputs.monthlyRequests ?? 100000;
        const readRequests = inputs.monthlyRequests ?? 100000;
        const writeCost = (writeRequests / 1_000_000) * UNIT_PRICES['dynamodb-write-per-million'];
        const readCost = (readRequests / 1_000_000) * UNIT_PRICES['dynamodb-read-per-million'];
        const storageCost = storageGB * UNIT_PRICES['dynamodb-storage-per-gb-month'];
        return {
            service: 'Amazon DynamoDB',
            monthlyCost: Math.round((writeCost + readCost + storageCost) * 100) / 100,
            breakdown: {
                writes: Math.round(writeCost * 100) / 100,
                reads: Math.round(readCost * 100) / 100,
                storage: Math.round(storageCost * 100) / 100,
            },
        };
    }
    // RDS (PostgreSQL/MySQL)
    const instanceCost = UNIT_PRICES['rds-db-t3-micro-per-hour'] * hours;
    const storageCost = storageGB * UNIT_PRICES['rds-storage-per-gb-month'];
    return {
        service: `Amazon RDS (${inputs.databaseEngine})`,
        monthlyCost: Math.round((instanceCost + storageCost) * 100) / 100,
        breakdown: {
            instance: Math.round(instanceCost * 100) / 100,
            storage: Math.round(storageCost * 100) / 100,
        },
    };
}
/**
 * Compara las tres alternativas de despliegue AWS.
 * Solo incluye alternativas compatibles con la arquitectura detectada.
 */
function compareDeploymentOptions(inputs) {
    const alternatives = [
        estimateAppRunner(inputs),
        estimateECSFargate(inputs),
        estimateLambda(inputs),
    ];
    const database = estimateDatabase(inputs);
    const computeTotal = alternatives.reduce((sum, a) => sum + a.monthlyCostUSD, 0);
    // Usamos el costo de la alternativa más barata como base para el total realista
    const cheapestCompute = Math.min(...alternatives.map(a => a.monthlyCostUSD));
    const dbCost = database?.monthlyCost ?? 0;
    const totalMonthlyCost = Math.round((cheapestCompute + dbCost) * 100) / 100;
    return {
        region: inputs.region,
        consultedAt: new Date().toISOString(),
        alternatives,
        database,
        totalMonthlyCostUSD: totalMonthlyCost,
        assumptions: [
            'Precios on-demand, región us-east-1 (estimación, no cotización oficial)',
            'No incluye costos de transferencia de datos entre regiones',
            'No incluye soporte empresarial ni impuestos',
            'Los precios pueden variar según uso real y región',
        ],
    };
}
//# sourceMappingURL=index.js.map