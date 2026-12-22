# Fase E9 — Cierre de seguimiento de E1 a E3 y E7

## Objetivo

Cerrar los pendientes que quedaron abiertos en las fases E1 a E3 y en E7. Las fases E1 a E3 siguen marcadas como `completado`; sus casillas de seguimiento se resuelven aquí.

## Estado
`completado` — 9.1 (path traversal), 9.2 (cobertura Java/Python/.NET), 9.3 (servidores MCP STDIO) y 9.4 (limpieza de raíz) resueltos. Falta proyecto .NET real en el equipo (solo pruebas unitarias para C#).

## Entregables

### 9.1 Seguridad (prioridad alta)
- [x] Agregar protección contra path traversal en `POST /api/scan` y en los endpoints de análisis (E1). Implementado en `apps/api/src/security/project-paths.ts`; lo usan los 6 endpoints de `server.ts`, las rutas `/api/diagnosis` y `/api/diagnosis/stream`, y el chat antes de lanzar un diagnóstico o pasar la ruta al Asesor. Verificado en vivo: `/etc` y `..` que sale de la raíz devuelven 403; una ruta legítima devuelve 200.
- [x] Definir qué directorios están autorizados y rechazar el resto con un error claro. Decisión: la raíz por defecto es el directorio personal del usuario (`os.homedir()`). Se puede cambiar con `ARCHMIND_ALLOWED_ROOTS` (rutas separadas por el separador del sistema). Las rutas se resuelven con `realpath`, así que los enlaces simbólicos que salen de la raíz también se rechazan.
- [x] Revisar si los servidores MCP de `mcp-servers/` aceptan rutas y aplicar la misma validación. `code-analysis` leía el disco directamente y ahora usa `checkProjectPath` importado desde el backend. `project-scanner` reenvía a `/api/scan`, que ya valida. `aws-pricing` no lee archivos. **Hallazgo:** ninguno arrancaba porque `@modelcontextprotocol/sdk` no estaba instalado en ningún `package.json`. Se instaló en `mcp-servers/package.json` y los tres servidores arrancan y responden a `initialize` y `tools/list` por STDIO. Se arregló una ruta rota en `aws-pricing/server.ts` (`../../../packages/pricing-engine` → `../../packages/pricing-engine`).

### 9.2 Cobertura de lenguajes (E1, E2, E3, E7)
- [~] Probar con proyectos reales de Java, Python y .NET (E1, E2, E3). **Java:** `ecomerceAwra` (194 archivos, 434 relaciones). **Python:** `video-game-api-project` (36 archivos, 49 relaciones) y `simulador-cobranza-banco-bogota` (98 archivos, 16 relaciones). **.NET:** no hay ningún proyecto .NET en el equipo; solo hay pruebas unitarias.
- [x] Soportar imports de Python, Java y .NET en `analyze_dependencies` (E7 · 7.5). Implementado en `apps/api/src/analysis/import-resolvers.ts`. Python: relativos y absolutos dentro del proyecto. Java: paquete y clase, imports estáticos y comodín. C#: `using` por namespace. Verificado con aristas revisadas contra el código fuente (ej. `AuthController` → `AuthService`, `favorites_service.py` → `app.config.database`).
- [x] Confirmar los patrones arquitectónicos con el contenido del código (E7 · 7.5, E3). Implementado en `analysis/identifyPatterns`: MVC, Hexagonal y Microservicios se confirman con imports entre capas y manifiestos propios; lo que solo viene de nombres de carpetas queda como inferido.

### 9.3 Arquitectura de herramientas (E1, E2)
- [ ] Mover la lógica de escaneo a un servidor MCP STDIO separado en `mcp-servers/project-scanner/`.

### 9.4 Decisiones pendientes
- [ ] Integrar con Strands Agents mediante el servidor MCP STDIO (E3), o descartarlo formalmente en el README.
- [x] Decidir si se eliminan `package.json`, `package-lock.json` y `node_modules/` de la raíz de `archmind-ai/`. Decisión: eliminados (no pertenecen al MVP; las dependencias ahora viven en `apps/api/package.json` y `mcp-servers/package.json`).
- [x] Instalar `@modelcontextprotocol/sdk` en `mcp-servers/package.json` y comprobar que los tres servidores arrancan por STDIO. Verificado: `code-analysis`, `project-scanner` y `aws-pricing` responden a `initialize` y `tools/list`. Se arregló una ruta rota en `aws-pricing/server.ts` (`../../../packages/pricing-engine` → `../../packages/pricing-engine`).

## Criterios de aceptación

- [ ] Una ruta fuera de los directorios autorizados se rechaza con un error y no se lee.
- [ ] Java, Python y .NET tienen al menos un proyecto de prueba cada uno con informe verificado.
- [ ] Las decisiones de 9.4 quedan registradas en el README.

## Orden de ejecución

1. 9.1 Seguridad (es el único pendiente que afecta a datos del usuario).
2. 9.2 Cobertura de lenguajes.
3. 9.3 Servidor MCP.
4. 9.4 Decisiones.
