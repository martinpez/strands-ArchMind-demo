# 📁 Fases del proyecto ArchMind AI

Esta carpeta contiene el seguimiento del MVP (E1 a E6), de la mejora de calidad del diagnóstico (E7) y del chat con memoria (E8).

Cada fase tiene:
- **Objetivo**: qué se quiere lograr.
- **Entregables**: qué archivos o funcionalidades debe producir.
- **Criterios de aceptación**: qué se debe verificar para dar la fase como completada.
- **Estado**: `pendiente` | `en curso` | `completado`.

## Orden de ejecución

| Fase | Nombre | Descripción | Estado |
|------|--------|-------------|--------|
| E1 | Project Discovery | Seleccionar y escanear proyectos locales | completado |
| E2 | Technology Detection | Detectar lenguajes y frameworks | completado |
| E3 | Architecture Analysis | Reconstruir componentes y dependencias | completado |
| E4 | AI Diagnosis | Generar diagnóstico con evidencias (chatbot) | completado |
| E5 | AWS Cost Advisor | Comparar alternativas y estimaciones de costo | completado |
| E6 | Chatbot / Informe | Mostrar resultados y exportar informe | completado |
| E7 | Evidencia y consolidación | Hallazgos verificables, contexto compartido, prompts con reglas, herramientas con cobertura e informe único | completado |
| E8 | Chat de orquestación y memoria | Chat único sin pestañas, memoria de conversación, reglas y recomendaciones por proyecto | en curso (8.1-8.4, 8.6-8.8 implementados; 8.5 parcial; 8.2 pendiente navegador) |
| E9 | Cierre de seguimiento | Path traversal, cobertura Java/Python/.NET, servidor MCP del escáner y decisiones pendientes de E1 a E3 y E7 | completado |

> 🎉 **MVP completado**: todas las fases E1–E6 entregadas.
>
> 🔧 **E7 completada**: mejora de calidad del diagnóstico (línea base, hallazgos verificables, reglas por agente, cobertura y informe único). Ver `E7-evidencia-y-consolidacion.md`.
>
> 💬 **E8 en curso**: chat único, detección de intención, memoria por proyecto (proyectos, reglas, recomendaciones, consultas) implementados y verificados por API. 8.5 parcial (falta flujo de confirmación de inferencia). 8.2 pendiente de verificación en navegador. Ver `E8-chat-orquestacion-y-memoria.md`.

> **Regla de oro:** No empezar a programar los agentes hasta definir el modelo de datos y el contrato del Project Scanner MCP (ver E1).

## Progreso actual

- **E1 completada**: Backend Express en `apps/api/src/server.ts` corriendo en `http://localhost:3000`. Endpoint `POST /api/scan`. Frontend Angular en `apps/chatbot/`.
- **E2 completada**: Detección de 8 lenguajes, 17+ frameworks, bases de datos e infraestructura.
- **E3 completada**: 5 endpoints de code analysis + servidor MCP STDIO en `mcp-servers/code-analysis/`.
- **E4 completada**: Agentes Strands-style con ciclo ReAct, memory, connection hooks, 5 agentes especializados, endpoint `POST /api/diagnosis`.
- **E5 completada**: Pricing engine con fórmulas deterministas, servidor MCP AWS Pricing, endpoint `POST /api/aws-pricing/compare`.
- **E6 completada**: Front Angular con tabs (Escaneo / Diagnóstico / Historial), persistencia SQLite, exportación markdown con diagrama Mermaid, pruebas Vitest (6/6 pasando).

## Endpoints disponibles (puerto 3000)

- `POST /api/scan` — Metadata del proyecto
- `POST /api/analyze-dependencies` — Grafo de dependencias
- `POST /api/detect-circular-dependencies` — Detección de ciclos
- `POST /api/analyze-module-structure` — Estructura de módulos por capa
- `POST /api/identify-architecture-patterns` — Patrones arquitectónicos
- `POST /api/calculate-code-metrics` — Métricas de código
- `POST /api/diagnosis` — Diagnóstico completo con 5 agentes
- `POST /api/aws-pricing/compare` — Comparar alternativas AWS con costos
- `GET /api/history` — Historial de análisis previos (SQLite)
- `GET /api/history/:id` — Análisis por ID
- `POST /api/history/save` — Guardar análisis en historial
- `GET /api/export/markdown/:id` — Exportar informe en markdown
- `GET /api/projects` — Listar proyectos con reglas activas
- `GET /api/projects/:id/rules` — Reglas de un proyecto
- `POST /api/projects/:id/rules` — Agregar regla a un proyecto
- `PATCH /api/projects/:id/rules/:ruleId` — Activar/desactivar regla
- `DELETE /api/projects/:id/rules/:ruleId` — Borrar regla
- `PUT /api/projects/:id` — Renombrar proyecto
- `GET /api/memory/query` — Consultas de memoria (por fecha, proyecto, reglas)

## Cómo ejecutar

```bash
# Backend (puerto 3000)
cd apps/api
npm install
npx tsc && node dist/server.js

# Frontend (puerto 4200)
cd apps/chatbot
npm install
npm start
```

## Próximos pasos (post-MVP)

- Configurar un proveedor LLM real (Ollama local o Amazon Bedrock) en `apps/api/src/agents/llm-provider.ts`
- Integrar Strands Agents oficial en lugar del orquestador propio
- Probar con proyectos reales de Java, Python y .NET
- Dashboard web (fuera del alcance del MVP)
