# Fase E3 — Architecture Analysis

## Objetivo
Reconstruir componentes y dependencias del proyecto, identificando relaciones arquitectónicas verificables.

## Estado
`completado` ✅

## Entregables ✅

- `apps/api/src/server.ts` con 5 endpoints de código analysis:
  - `POST /api/analyze-dependencies` — grafo de dependencias entre archivos .ts/.js
  - `POST /api/detect-circular-dependencies` — detección de ciclos (algoritmo DFS)
  - `POST /api/analyze-module-structure` — organización de módulos por capa (presentation/application/domain/infrastructure)
  - `POST /api/identify-architecture-patterns` — patrones: capas, monolito modular, microservicios, hexagonal
  - `POST /api/calculate-code-metrics` — archivos, líneas, tamaño, promedio por archivo
- `mcp-servers/code-analysis/server.ts` — Servidor MCP STDIO con las mismas 5 herramientas para integración con Strands Agents (E4)
- `packages/contracts/ArchitectureModel.ts` — modelo intermedio de arquitectura (ya definido)

## ¿Qué detecta cada endpoint?

| Endpoint | Qué devuelve | Ejemplo |
|----------|-------------|---------|
| `analyze-dependencies` | Mapa `archivo → [archivos importados]` | `{"src/server.ts": ["src/contracts/ProjectMetadata"]}` |
| `detect_circular_dependencies` | Lista de ciclos encontrados | `{"cycles":[],"count":0}` |
| `analyze_module_structure` | Módulos con capa asignada | `{"src": {"layer": "unknown", "type": "library"}}` |
| `identify_architecture_patterns` | Patrones + evidencias | `{"patterns":["Monolito modular"],"evidence":[...]}` |
| `calculate_code_metrics` | totalFiles, totalLines, totalSize, averageLinesPerFile | `{"totalFiles":2,"totalLines":726,...}` |

## Seguridad ✅

- Respeta `IGNORE_DIRS` (node_modules, .git, dist, build, etc.)
- Solo lectura del directorio autorizado
- Validación de que `projectPath` sea un directorio existente

## Quedan pendientes (seguimiento)

- [ ] Integrar con Strands Agents en E4 mediante el servidor MCP STDIO
- [ ] Probar con proyectos reales de Java, Python y .NET para verificar detección de patrones

## Estado
`completado` ✅
