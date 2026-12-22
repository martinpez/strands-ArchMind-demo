# Fase E6 — Chatbot / Informe

## Objetivo
Construir la interfaz de usuario que recibe la ruta del proyecto y devuelve el informe arquitectónico por chat, con persistencia local y exportación.

## Estado
`completado` ✅

## Entregables ✅

### Frontend Angular (`apps/chatbot/`)
- `src/app/components/chat/chat.component.ts` — Componente con 3 tabs: Escaneo, Diagnóstico, Historial
- `src/app/components/chat/chat.component.html` — UI con tabs, tabla de historial y botones de exportación
- `src/app/services/scan.service.ts` — Llama a `POST /api/scan`
- `src/app/services/diagnosis.service.ts` — Llama a `/api/diagnosis`, `/api/history` y `/api/export/markdown/:id`
- `src/app/contracts/ProjectMetadata.ts` y `DiagnosisResult.ts` — Contratos del front
- `src/app/app.config.ts` — `provideHttpClient()` + router
- `src/app/app.routes.ts` — Ruta raíz hacia ChatComponent

### Backend
- `apps/api/src/services/history.service.ts` — Persistencia SQLite con `better-sqlite3` (tabla `analyses`)
- `apps/api/src/routes/history.ts` — Endpoints de historial y exportación markdown
- `apps/api/src/routes/diagnosis.ts` — Guarda automáticamente cada diagnóstico en el historial
- `apps/api/src/pricing-engine/index.test.ts` — 6 pruebas Vitest (todas pasando)

## Funcionalidades

| Funcionalidad | Dónde |
|---------------|-------|
| Escaneo de proyecto desde el chat | Tab "Escaneo" |
| Diagnóstico completo con 5 agentes | Tab "Diagnóstico" |
| Historial de análisis (SQLite) | Tab "Historial" |
| Exportación markdown con diagrama Mermaid | Botón "⬇️ Markdown" en historial |
| Diagrama Mermaid del flujo de agentes | Sección en el informe |

## Criterios de aceptación

- [x] El usuario puede seleccionar un proyecto local y recibir el informe por chat
- [x] El informe incluye diagnóstico arquitectónico + comparación de costos AWS
- [x] Se conservan los análisis anteriores en SQLite local
- [x] No hay dashboard web (solo chat)
- [x] Pruebas con Vitest pasando (6/6)

## Endpoints de esta fase

```
GET  /api/history                 → lista de análisis previos
GET  /api/history/:id             → análisis por ID
POST /api/history/save            → guardar análisis manualmente
GET  /api/export/markdown/:id     → descargar informe .md
```

## Cómo verificar

```bash
# Backend
cd apps/api && npx tsc && node dist/server.js

# Front
cd apps/chatbot && npm start   # http://localhost:4200

# Pruebas
cd apps/api && npx vitest run  # 6/6 passing
```

## Estado
`completado` ✅
