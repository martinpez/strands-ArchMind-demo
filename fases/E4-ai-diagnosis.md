# Fase E4 — AI Diagnosis

## Objetivo
Generar un diagnóstico arquitectónico con evidencias, usando agentes de IA (estilo Strands Agents) que interpreten los resultados de los analizadores.

## Estado
`completado` ✅

## Entregables ✅

### Core del agente
- `agents/orchestrator.ts` — Ciclo ReAct (razonar-actuar-observar) con maxIterations configurable
- `agents/llm-provider.ts` — Interfaz `LLMProvider` + `BaseLLMProvider` (mock). Extensible a Ollama o Bedrock
- `agents/memory.ts` — `ShortTermMemory` con ventana configurable (default 10 mensajes)
- `agents/connection-hook.ts` — `ConnectionHook` interface + `LoggingConnectionHook` + `SystemPromptHook`
- `agents/tools/types.ts` — Interfaz `Tool`
- `agents/tools/index.ts` — Registro de 6 herramientas

### Herramientas (tools)
- `scan_project` — Llama a `POST /api/scan`
- `analyze_dependencies` — Llama a `POST /api/analyze-dependencies`
- `detect_circular_dependencies` — Llama a `POST /api/detect-circular-dependencies`
- `analyze_module_structure` — Llama a `POST /api/analyze-module-structure`
- `identify_architecture_patterns` — Llama a `POST /api/identify-architecture-patterns`
- `calculate_code_metrics` — Llama a `POST /api/calculate-code-metrics`

### Agentes especializados
- `agents/discovery-agent.ts` — Descubre tecnologías y componentes
- `agents/architecture-agent.ts` — Reconstruye arquitectura y patrones
- `agents/quality-agent.ts` — Analiza calidad, riesgos y dependencias circulares
- `agents/cloud-advisor-agent.ts` — Evalúa alternativas AWS (App Runner, ECS Fargate, Lambda)
- `agents/supervisor-agent.ts` — Coordinación y consolidación del informe final

### MCP
- `mcp-servers/project-scanner/server.ts` — Servidor MCP STDIO con herramientas `scan_project` y `extract_architecture_metadata`

### Backend
- `apps/api/src/routes/diagnosis.ts` — Endpoint `POST /api/diagnosis` que ejecuta el SupervisorAgent

## Ciclo ReAct implementado

```
Usuario → Orchestrator → LLM → (¿usar tool?) → Tool → Observar → LLM → Respuesta final
     ↑                                                    ↓
     └─────────────── Memoria breve (últimos N) ─────────┘
     └─────────────── Connection Hooks (antes/después) ──┘
```

## Endpoint de diagnóstico

```
POST /api/diagnosis
Body: { "projectPath": "/ruta/al/proyecto" }

Respuesta:
{
  "discovery": "...",
  "architecture": "...",
  "quality": "...",
  "cloudAdvisor": "...",
  "finalReport": "..."
}
```

## Reglas del agente (no negociables)
- [x] Nunca inventa métricas sin evidencia
- [x] Cada recomendación justificada con evidencias
- [x] Explica por qué descarta alternativas
- [x] Connection hook se ejecuta y puede modificar el contexto
- [x] Flujo controlado por el Supervisor Agent

## Configurar proveedor LLM real

Editar `agents/llm-provider.ts` y reemplazar `BaseLLMProvider` con `OllamaProvider` o `BedrockProvider`. Ejemplo Ollaya:

```typescript
export class OllamaProvider implements LLMProvider {
  private baseUrl = 'http://localhost:11434';
  private model = 'llama3.1';

  async complete(messages: LLMMessage[]): Promise<string> {
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: false,
      }),
    });
    const data = await res.json();
    return data.message?.content || 'Sin respuesta';
  }
}
```

## Estado
`completado` ✅
