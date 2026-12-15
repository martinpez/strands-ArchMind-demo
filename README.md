# 🧠 ArchMind AI — Chatbot de Análisis Arquitectónico (MVP)

## 1. Definición del producto

**ArchMind AI** es una aplicación local de análisis arquitectónico de software basada en agentes de IA y servidores MCP. Un desarrollador selecciona un repositorio local; ArchMind inspecciona su estructura, identifica tecnologías, reconstruye la arquitectura, evalúa características, genera recomendaciones y compara alternativas de infraestructura en AWS con estimación de costos.

> **Decisión clave:** ArchMind no depende de un lenguaje de programación específico para comenzar el análisis. Tiene un núcleo de inspección genérico y analizadores especializados ampliables progresivamente.

### Alcance del MVP (chatbot, sin dashboard)

- ✅ Interfaz: chatbot local (CLI o API REST simple) — **sin dashboard web**
- ✅ Ejecución: 100 % local
- ✅ Lenguajes: multilenguaje (Node.js, Java, Python, .NET, Go, Rust, PHP)
- ✅ Framework de agentes: Strands Agents
- ✅ Integración: MCP (Model Context Protocol)
- ✅ Cloud: AWS (solo para consulta de precios, nunca se sube código)
- ✅ Funcionalidad inicial: diagnóstico arquitectónico + comparación de costos AWS
- ❌ No realiza modificaciones de código
- ❌ No despliega infraestructura automáticamente
- ❌ No hay dashboard web (solo informe por consola/chat)

---

## 2. Arquitectura general

Cuatro capas, simplificadas para el alcance de chatbot:

| Capa | Responsabilidad | Tecnología sugerida |
|------|----------------|---------------------|
| **Presentación** | Chatbot local (CLI o REST) que recibe la ruta del proyecto y devuelve el informe | Node.js + TypeScript, CLI o Fastify |
| **Orquestación** | Agentes y coordinación del flujo | Strands Agents (TypeScript) |
| **Inteligencia técnica** | Analizadores deterministas que recopilan evidencias | Tree-sitter, parsers estáticos |
| **Integración** | Servidores MCP y servicios externos | MCP TypeScript SDK (STDIO) |

### Flujo de ejecución (basado en tu diagrama, sin Dashboard)

```
Usuario selecciona proyecto
        ↓
Project Scanner MCP
        ↓
Inventario técnico
        ↓
Discovery Agent
        ↓
├── Architecture Agent ───┐
└── Quality Agent ────────┘
        ↓
Architecture Assessment
        ↓
Cloud Advisor Agent
        ↓
AWS Pricing MCP
        ↓
Costos y alternativas
        ↓
Supervisor Agent
        ↓
Informe arquitectónico (chat/consola)
```

**Separación importante:** los analizadores recopilan evidencias; los agentes las interpretan. El agente nunca inventa métricas (ej. no dice "soporte 10.000 usuarios" sin evidencia).

---

## 3. Diseño de los agentes

| Agente | Responsabilidad | Resultado |
|--------|----------------|-----------|
| **Discovery Agent** | Descubrir tecnologías y componentes | Inventario técnico |
| **Architecture Agent** | Reconstruir y evaluar la arquitectura | Diagnóstico arquitectónico |
| **Quality Agent** | Analizar estructura, dependencias y riesgos | Informe de calidad |
| **Cloud Advisor Agent** | Evaluar alternativas de despliegue en AWS | Propuesta de infraestructura |
| **Supervisor Agent** | Controlar el flujo y consolidar resultados | Informe arquitectónico final |

---

## 4. Diseño de los servidores MCP

### A. Project Scanner MCP (prioridad máxima)

Acceso de lectura al directorio seleccionado.

| Tool | Función |
|------|---------|
| `scan_project` | Escanea estructura de carpetas |
| `detect_languages` | Detecta lenguajes de programación |
| `detect_frameworks` | Identifica frameworks usados |
| `find_manifests` | Localiza archivos de configuración |
| `inspect_project_structure` | Construye árbol de componentes |
| `extract_architecture_metadata` | Consolida metadatos del proyecto |

**Detectores por lenguaje (reglas):**
- JavaScript/TypeScript: `package.json`, `tsconfig.json`
- Java: `pom.xml`, `build.gradle`
- Python: `pyproject.toml`, `requirements.txt`
- .NET: `.csproj`, `.sln`
- Go: `go.mod`
- Rust: `Cargo.toml`
- PHP: `composer.json`

También detecta Docker, Kubernetes, Terraform y configuraciones de CI/CD.

### B. Code Analysis MCP

| Tool | Función |
|------|---------|
| `analyze_dependencies` | Analiza dependencias del proyecto |
| `detect_circular_dependencies` | Detecta dependencias circulares |
| `analyze_module_structure` | Analiza estructura de módulos |
| `identify_architecture_patterns` | Identifica patrones arquitectónicos |
| `calculate_code_metrics` | Calcula métricas de código |

Integración sugerida: **Tree-sitter** para análisis sintáctico multilenguaje.

### C. AWS Pricing MCP

| Tool | Función |
|------|---------|
| `search_aws_services` | Busca servicios AWS relevantes |
| `get_service_pricing` | Obtiene precios de servicios |
| `estimate_compute_cost` | Estima costo de cómputo |
| `estimate_database_cost` | Estima costo de base de datos |
| `compare_deployment_options` | Compara opciones de despliegue |

**Importante:** los precios se calculan en código con fórmulas deterministas. El agente solo interpreta los resultados, no calcula precios.

### D. Documentation MCP

Consulta documentación oficial de tecnologías identificadas (Node.js, PostgreSQL, Docker, AWS, frameworks detectados) para justificar recomendaciones con fuentes técnicas.

---

## 5. Modelo intermedio de arquitectura (contrato común)

Independientemente del lenguaje, el scanner entrega un contrato normalizado:

```json
{
  "project": {
    "name": "business-platform",
    "path": "/home/usuario/proyectos/mi-app",
    "languages": ["TypeScript", "JavaScript"],
    "frameworks": ["Angular", "NestJS"],
    "databases": ["PostgreSQL"],
    "infrastructure": ["Docker"],
    "components": [
      {
        "name": "frontend",
        "type": "frontend",
        "technology": "Angular",
        "path": "/apps/frontend"
      },
      {
        "name": "backend",
        "type": "api",
        "technology": "NestJS",
        "path": "/apps/backend"
      }
    ],
    "relationships": [
      { "from": "frontend", "to": "backend", "type": "HTTP REST" }
    ]
  }
}
```

**Sistema de plugins de detección:** cada nuevo lenguaje agrega un detector que cumple este contrato sin modificar el núcleo de ArchMind.

---

## 6. Comparación de costos AWS (MVP)

Tres alternativas de despliegue evaluadas solo cuando sean compatibles con la arquitectura detectada:

| Alternativa | Cuándo aplicar |
|-------------|----------------|
| **A. AWS App Runner** | Aplicaciones web contenerizadas con administración simplificada |
| **B. Amazon ECS con Fargate** | Aplicaciones que necesitan mayor control sobre servicios contenerizados |
| **C. AWS Lambda** | Componentes compatibles con ejecución basada en eventos (serverless) |

### Variables para calcular costos

| Recurso | Variables |
|---------|-----------|
| Cómputo | CPU, RAM, horas de ejecución |
| Base de datos | Motor, almacenamiento, capacidad |
| Red | Tráfico de entrada y salida |
| Almacenamiento | GB mensuales |
| Disponibilidad | Redundancia y réplicas |
| Observabilidad | Logs y métricas |

### Salida esperada

El informe debe presentar (no como cotización definitiva):
- Servicios necesarios
- Supuestos utilizados
- Región AWS
- Precio unitario consultado
- Consumo estimado
- Costo mensual proyectado
- Fecha de consulta

---

## 7. Stack tecnológico definitivo

| Capa | Tecnología |
|------|------------|
| Frontend / Interfaz | CLI simple (Node.js) o API REST mínima (Fastify) |
| Estilos (si hay web mínima) | Tailwind CSS |
| Backend | Node.js + Fastify |
| Agentes | Strands Agents TypeScript |
| Validación | Zod |
| MCP | MCP TypeScript SDK (v2) |
| Análisis sintáctico | Tree-sitter |
| Persistencia local | SQLite (historial de análisis) |
| Diagramas | Mermaid (para informe en texto/markdown) |
| Testing | Vitest |
| Empaquetado | Docker (entornos de prueba) |

---

## 8. Estructura del repositorio

```
archmind-ai/
│
├── apps/
│   └── chatbot/
│       ├── src/
│       │   ├── cli/
│       │   ├── routes/
│       │   └── services/
│       └── package.json
│
├── agents/
│   ├── supervisor/
│   ├── discovery/
│   ├── architecture/
│   ├── quality/
│   └── cloud-advisor/
│
├── mcp-servers/
│   ├── project-scanner/
│   ├── code-analysis/
│   ├── aws-pricing/
│   └── documentation/
│
├── packages/
│   ├── contracts/
│   ├── architecture-model/
│   ├── detectors/
│   ├── pricing-engine/
│   └── shared/
│
├── infrastructure/
│   └── docker/
│
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── mcp/
│   └── specifications/
│
├── tests/
│   ├── integration/
│   └── e2e/
│
├── package.json
└── README.md
```

---

## 9. Seguridad y ejecución local

**Política de seguridad del MVP (no negociable):**
- Lectura solo del directorio autorizado por el usuario
- Exclusión de secretos y archivos sensibles (`.env`, `.ssh`, `secrets.json`, etc.)
- Sin ejecución de scripts encontrados en el repositorio analizado
- Sin modificaciones del código analizado
- Validación de rutas y protección contra path traversal
- Credenciales AWS mediante configuración segura, nunca dentro del repositorio

**Dos operaciones distinguibles:**
1. **Análisis local:** el código permanece en tu máquina.
2. **Consulta AWS:** únicamente se envían solicitudes de información y parámetros de estimación, **nunca el código fuente**.

> Ejecutar localmente no significa que los datos nunca salgan de tu equipo. Si usas un proveedor de modelos mediante API, los prompts y fragmentos que le envíes pueden salir de la máquina. Se recomienda minimizar esos datos y permitir configurar el proveedor (Ollama local o Bedrock).

---

## 10. Plan de construcción del MVP (6 entregas)

| Entrega | Resultado |
|---------|-----------|
| **E1. Project Discovery** | Seleccionar y escanear proyectos locales |
| **E2. Technology Detection** | Detectar lenguajes y frameworks |
| **E3. Architecture Analysis** | Reconstruir componentes y dependencias |
| **E4. AI Diagnosis** | Generar diagnóstico con evidencias (chatbot) |
| **E5. AWS Cost Advisor** | Comparar alternativas y estimaciones de costo |
| **E6. Chatbot / Informe** | Mostrar resultados y exportar informe en markdown/texto |

### Criterios de definición de MVP terminado

- Puede analizar al menos proyectos de Node.js, Java, Python y .NET
- Detecta tecnologías y componentes con evidencias
- Identifica relaciones arquitectónicas verificables
- Genera un diagnóstico con fortalezas, riesgos y oportunidades
- Compara alternativas de despliegue AWS cuando sean compatibles
- Expone supuestos y fuentes de las estimaciones
- Conserva los análisis anteriores (SQLite local)
- No modifica los proyectos inspeccionados
- Entrega el informe por chat/consola, sin dashboard web

---

## 11. Por dónde comenzar realmente

**No empieces programando los agentes.** Empieza por definir el modelo de datos y el contrato del Project Scanner MCP.

**Orden sugerido:**
1. Diseñar `ProjectMetadata` y `ArchitectureModel` (contratos compartidos en `packages/contracts`)
2. Implementar Project Scanner MCP
3. Probarlo con proyectos reales de diferentes lenguajes
4. Implementar Architecture Agent
5. Integrar Strands Agents y el Supervisor
6. Incorporar AWS Pricing MCP
7. Construir el chatbot (CLI o API REST mínima)
8. (Opcional) Dashboard web — **fuera de alcance del MVP actual**

---

## 12. Recomendación de diseño

ArchMind no debe recomendar la arquitectura más sofisticada, sino la que mejor responda a los requisitos reales del proyecto. Un monolito modular bien diseñado puede ser una decisión mucho mejor que una arquitectura de microservicios.

**Objetivo final:** que ArchMind justifique técnicamente cada recomendación, muestre las evidencias que la respaldan y explique por qué descarta otras alternativas. Esa es la característica que lo convierte en una herramienta de ingeniería y no simplemente en otro chatbot conectado a MCP.

---

## Documentación de referencia

- [Strands Agents](https://strandsagents.com) — framework de agentes
- [Strands MCP Integration](https://strandsagents.com/docs/user-guide/sdk/tools/mcp-tools/) — conexión de agentes con MCP
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) — implementación de servidores y clientes MCP
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) — análisis sintáctico multilenguaje
- [AWS Pricing Documentation](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/price-changes.html) — referencia para estudiar precios