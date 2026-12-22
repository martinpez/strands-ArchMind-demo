# Fase E1 — Project Discovery

## Objetivo
Definir el modelo de datos y el contrato del Project Scanner MCP, y poder seleccionar y escanear proyectos locales de diferentes lenguajes.

## Estado
`completado`

## Entregables ✅

- `packages/contracts/ProjectMetadata.ts` — contrato normalizado de metadatos del proyecto
- `packages/contracts/ArchitectureModel.ts` — modelo intermedio de arquitectura (extiende ProjectMetadata)
- `apps/api/src/server.ts` — Backend Express TypeScript con endpoint `POST /api/scan`
- `apps/chatbot/src/app/contracts/ProjectMetadata.ts` — copia del contrato para el front Angular
- `apps/chatbot/src/app/services/scan.service.ts` — Servicio Angular que llama al backend
- `apps/chatbot/src/app/components/chat/chat.component.ts` — Componente chat con input de ruta y visualización JSON
- `apps/chatbot/src/app/components/chat/chat.component.html` — Template del chat
- `apps/chatbot/src/app/app.routes.ts` — Rutas hacia ChatComponent

## ¿Qué implementa el backend?

- `POST /api/scan` recibe `{ projectPath }` y devuelve `ProjectMetadata`
- Detección de manifiestos: `package.json`, `tsconfig.json`, `pom.xml`, `build.gradle`, `pyproject.toml`, `requirements.txt`, `.csproj`, `.sln`, `go.mod`, `Cargo.toml`, `composer.json`
- Detección de lenguajes a partir de manifiestos
- Detección de frameworks (Angular, React, Vue, Express, NestJS, Spring Boot) desde `package.json`
- Detección de bases de datos (PostgreSQL, MySQL, MongoDB) desde dependencias
- Exclusión de carpetas sensibles: `node_modules`, `.git`, `.next`, `dist`, `build`, `.angular`, `target`, `bin`, `obj`
- Exclusión de archivos secretos: `.env`, `.ssh`, `secrets.json`
- Solo lectura del directorio autorizado (sin modificar nada)

## Quedan pendientes (seguimiento)

- [ ] Mover la lógica de escaneo a un servidor MCP STDIO separado (`mcp-servers/project-scanner/`)
- [ ] Probar con proyectos reales de Java, Python y .NET
- [ ] Agregar protección contra path traversal explícita
