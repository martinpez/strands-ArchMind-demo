# Fase E5 — AWS Cost Advisor

## Objetivo
Evaluar alternativas de despliegue en AWS y generar estimaciones de costo usando el AWS Pricing MCP.

## Estado
`completado` ✅

## Entregables ✅

### Pricing Engine
- `packages/pricing-engine/index.ts` — Fórmulas deterministas para 3 alternativas:
  - **App Runner**: vCPU/hora + memoria/GB-hora + solicitudes/millon
  - **ECS Fargate**: vCPU/hora + memoria/GB-hora
  - **Lambda**: GB-segundo + solicitudes/millon
- `packages/pricing-engine/index.ts` — Estimación de base de datos (RDS PostgreSQL/MySQL, DynamoDB)
- `packages/pricing-engine/index.ts` — Función `compareDeploymentOptions()` que compara las 3 alternativas

### Servidor MCP
- `mcp-servers/aws-pricing/server.ts` — Servidor MCP STDIO con 5 herramientas:
  - `search_aws_services` — Busca servicios AWS relevantes
  - `get_service_pricing` — Obtiene precios unitarios
  - `estimate_compute_cost` — Estima costo de cómputo
  - `estimate_database_cost` — Estima costo de base de datos
  - `compare_deployment_options` — Compara las 3 alternativas

### Backend
- `apps/api/src/routes/aws-pricing.ts` — Endpoint `POST /api/aws-pricing/compare`
- `apps/api/src/pricing-engine/index.ts` — Copia del pricing engine para el backend

### Precios unitarios (us-east-1, aproximados)
| Servicio | Precio unidad |
|----------|--------------|
| App Runner vCPU/hora | $0.0064 |
| App Runner Memoria/GB-hora | $0.0034 |
| App Runner Solicitudes/millon | $0.004 |
| Fargate vCPU/hora | $0.04048 |
| Fargate Memoria/GB-hora | $0.004445 |
| Lambda GB-segundo | $0.0000166667 |
| Lambda Solicitudes/millon | $0.20 |
| RDS t3.micro/hora | $0.017 |
| RDS Almacenamiento/GB-mes | $0.115 |
| DynamoDB Escritura/millon | $1.25 |
| DynamoDB Lectura/millon | $0.25 |
| DynamoDB Almacenamiento/GB-mes | $0.25 |

## Endpoint de comparación AWS

```
POST /api/aws-pricing/compare
Body: {
  "projectPath": "/ruta/al/proyecto",
  "vCPU": 2,
  "memoryGB": 4,
  "monthlyRequests": 50000,
  "databaseEngine": "postgresql",
  "storageGB": 50,
  "region": "us-east-1"
}

Respuesta:
{
  "region": "us-east-1",
  "consultedAt": "2026-12-15T14:49:07.461Z",
  "alternatives": [
    { "alternative": "app-runner", "monthlyCostUSD": 19.27, ... },
    { "alternative": "ecs-fargate", "monthlyCostUSD": 72.08, ... },
    { "alternative": "lambda", "monthlyCostUSD": 1.68, ... }
  ],
  "database": { "service": "Amazon RDS (postgresql)", "monthlyCost": 18.16, ... },
  "totalMonthlyCostUSD": 19.84,
  "assumptions": [...]
}
```

## Reglas de seguridad (MVP)
- [x] Los precios se calculan en código con fórmulas deterministas
- [x] El agente solo interpreta los resultados, no calcula precios
- [x] Nunca se sube código a AWS; solo se consultan precios
- [x] Se exponen supuestos, fuentes y fecha de consulta
- [x] No es una cotización definitiva

## Estado
`completado` ✅
