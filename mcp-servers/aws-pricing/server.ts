import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import {
  compareDeploymentOptions,
  UNIT_PRICES,
  type PricingInputs,
} from '../../../packages/pricing-engine';

const server = new Server(
  {
    name: 'archmind-aws-pricing',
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
      name: 'search_aws_services',
      description: 'Busca servicios AWS relevantes para la arquitectura detectada',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
          technologies: { type: 'array', items: { type: 'string' }, description: 'Tecnologías detectadas' },
        },
        required: ['projectPath'],
      },
    },
    {
      name: 'get_service_pricing',
      description: 'Obtiene precios unitarios de servicios AWS',
      inputSchema: {
        type: 'object',
        properties: {
          service: { type: 'string', description: 'Nombre del servicio AWS' },
          region: { type: 'string', description: 'Región AWS (default: us-east-1)' },
        },
        required: ['service'],
      },
    },
    {
      name: 'estimate_compute_cost',
      description: 'Estima costo de cómputo para una alternativa de despliegue',
      inputSchema: {
        type: 'object',
        properties: {
          alternative: { type: 'string', enum: ['app-runner', 'ecs-fargate', 'lambda'], description: 'Alternativa de despliegue' },
          vCPU: { type: 'number', description: 'vCPU necesarios' },
          memoryGB: { type: 'number', description: 'Memoria en GB' },
          monthlyHours: { type: 'number', description: 'Horas de ejecución por mes' },
          monthlyRequests: { type: 'number', description: 'Solicitudes por mes' },
          replicas: { type: 'number', description: 'Número de réplicas' },
          region: { type: 'string', description: 'Región AWS' },
        },
        required: ['alternative'],
      },
    },
    {
      name: 'estimate_database_cost',
      description: 'Estima costo de base de datos',
      inputSchema: {
        type: 'object',
        properties: {
          engine: { type: 'string', enum: ['postgresql', 'mysql', 'dynamodb', 'none'], description: 'Motor de base de datos' },
          storageGB: { type: 'number', description: 'Almacenamiento en GB' },
          monthlyHours: { type: 'number', description: 'Horas por mes' },
          monthlyRequests: { type: 'number', description: 'Solicitudes por mes' },
          region: { type: 'string', description: 'Región AWS' },
        },
        required: ['engine'],
      },
    },
    {
      name: 'compare_deployment_options',
      description: 'Compara las tres alternativas de despliegue AWS (App Runner, ECS Fargate, Lambda)',
      inputSchema: {
        type: 'object',
        properties: {
          projectPath: { type: 'string', description: 'Ruta absoluta del proyecto' },
          vCPU: { type: 'number', description: 'vCPU necesarios' },
          memoryGB: { type: 'number', description: 'Memoria en GB' },
          monthlyHours: { type: 'number', description: 'Horas de ejecución por mes' },
          monthlyRequests: { type: 'number', description: 'Solicitudes por mes' },
          replicas: { type: 'number', description: 'Número de réplicas' },
          databaseEngine: { type: 'string', enum: ['postgresql', 'mysql', 'dynamodb', 'none'], description: 'Motor de base de datos' },
          storageGB: { type: 'number', description: 'Almacenamiento en GB' },
          dbMonthlyHours: { type: 'number', description: 'Horas de BD por mes' },
          region: { type: 'string', description: 'Región AWS (default: us-east-1)' },
        },
        required: ['projectPath'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === 'search_aws_services') {
    const { projectPath, technologies } = args as { projectPath: string; technologies?: string[] };
    const services = determineRelevantServices(technologies ?? []);
    return {
      content: [{ type: 'text', text: JSON.stringify({ projectPath, services, region: 'us-east-1' }, null, 2) }],
    };
  }

  if (name === 'get_service_pricing') {
    const { service, region = 'us-east-1' } = args as { service: string; region?: string };
    const price = UNIT_PRICES[service] ?? null;
    return {
      content: [{ type: 'text', text: JSON.stringify({ service, region, price, note: 'Precio aproximado para estimación, no cotización oficial' }, null, 2) }],
    };
  }

  if (name === 'estimate_compute_cost') {
    const { alternative, vCPU = 1, memoryGB = 1, monthlyHours = 730, monthlyRequests = 100000, replicas = 1, region = 'us-east-1' } = args as PricingInputs & { alternative: string };
    const result = compareDeploymentOptions({
      region,
      vCPU,
      memoryGB,
      monthlyHours,
      monthlyRequests,
      replicas,
    });
    const alt = result.alternatives.find(a => a.alternative === alternative);
    return {
      content: [{ type: 'text', text: JSON.stringify(alt ?? { error: 'Alternativa no encontrada' }, null, 2) }],
    };
  }

  if (name === 'estimate_database_cost') {
    const { engine, storageGB = 20, monthlyHours = 730, monthlyRequests = 100000, region = 'us-east-1' } = args as { engine: string; storageGB?: number; monthlyHours?: number; monthlyRequests?: number; region?: string };
    const dbEstimate = {
      service: engine,
      monthlyHours,
      storageGB,
      monthlyRequests,
      region,
    };
    // Usar la lógica del pricing engine para calcular
    const inputs: PricingInputs = {
      region,
      databaseEngine: engine as any,
      storageGB,
      dbMonthlyHours: monthlyHours,
      monthlyRequests,
    };
    const db = require('../../../packages/pricing-engine').estimateDatabase(inputs);
    return {
      content: [{ type: 'text', text: JSON.stringify(db ?? { error: 'Motor no soportado' }, null, 2) }],
    };
  }

  if (name === 'compare_deployment_options') {
    const {
      projectPath,
      vCPU = 1,
      memoryGB = 1,
      monthlyHours = 730,
      monthlyRequests = 100000,
      replicas = 1,
      databaseEngine = 'none',
      storageGB = 20,
      dbMonthlyHours = 730,
      region = 'us-east-1',
    } = args as PricingInputs;

    const inputs: PricingInputs = {
      region,
      vCPU,
      memoryGB,
      monthlyHours,
      monthlyRequests,
      replicas,
      databaseEngine: databaseEngine as any,
      storageGB,
      dbMonthlyHours,
    };

    const result = compareDeploymentOptions(inputs);
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  }

  throw new Error(`Herramienta desconocida: ${name}`);
});

/**
 * Determina servicios AWS relevantes basados en tecnologías detectadas.
 */
function determineRelevantServices(technologies: string[]): string[] {
  const services = new Set<string>();

  // Siempre incluir estos servicios base
  services.add('AWS App Runner');
  services.add('Amazon ECS');
  services.add('AWS Fargate');
  services.add('AWS Lambda');

  const techs = technologies.map(t => t.toLowerCase());

  // Bases de datos
  if (techs.some(t => t.includes('postgres') || t.includes('postgresql'))) {
    services.add('Amazon RDS (PostgreSQL)');
  }
  if (techs.some(t => t.includes('mysql'))) {
    services.add('Amazon RDS (MySQL)');
  }
  if (techs.some(t => t.includes('mongo'))) {
    services.add('Amazon DocumentDB');
  }
  if (techs.some(t => t.includes('dynamodb'))) {
    services.add('Amazon DynamoDB');
  }

  // Contenedores
  if (techs.some(t => t.includes('docker') || t.includes('kubernetes'))) {
    services.add('Amazon ECS');
    services.add('Amazon EKS');
  }

  // Almacenamiento
  if (techs.some(t => t.includes('s3') || t.includes('storage'))) {
    services.add('Amazon S3');
  }

  // Observabilidad
  services.add('Amazon CloudWatch');

  return Array.from(services);
}

const transport = new StdioServerTransport();
server.connect(transport);