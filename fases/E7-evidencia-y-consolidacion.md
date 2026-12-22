# Fase E7 — Evidencia y consolidación del diagnóstico

## Objetivo
Mejorar la calidad del diagnóstico sin agregar agentes nuevos. ArchMind debe:
- Distinguir hechos, inferencias y recomendaciones, con evidencia para cada inferencia.
- Reconocer cuándo no tiene información suficiente en lugar de convertir limitaciones en riesgos.
- Evitar repetir herramientas entre agentes y compartir un único contexto de análisis.
- Entregar un único informe consolidado, con recomendaciones justificadas y alternativas de AWS verificadas.

## Estado
`completado` — 7.1 a 7.7 implementados y verificados. Criterios de aceptación cumplidos con evidencia en `fases/E7-*`. Pendientes heredados de E1–E3 (Java/Python/.NET, MCP STDIO) fuera de E7.

## Problemas que corrige

| # | Problema observado | Corrección prevista |
|---|--------------------|---------------------|
| 1 | Cada agente vuelve a ejecutar `scan_project`, `analyze_module_structure`, `analyze_dependencies` e `identify_architecture_patterns`. | Contexto compartido (7.2) |
| 2 | Confunde hechos con suposiciones. Ejemplo: "303.801 líneas sin documentación" se convierte en "riesgo crítico". | Evidence Engine (7.3) y reglas de prompts (7.4) |
| 3 | Recomienda migraciones sin problema demostrado (backend a TypeScript, separar repositorios, microservicios). | Reglas de Architecture Agent (7.4) |
| 4 | Errores en la recomendación AWS: App Runner como primera opción (ya no acepta clientes nuevos desde el 30/04/2026 según AWS), Lambda descartado para FastAPI (es compatible con Lambda Web Adapter o Mangum), frontend y backend en un mismo servicio, costos ECS fijos sin considerar el tráfico. | Actualización de Cloud Advisor (7.6) |
| 5 | Informe con cinco diagnósticos independientes y recomendaciones repetidas. | Informe unificado (7.7) |
| 6 | `analyze_dependencies → {}` se interpreta como ausencia de dependencias. `fetch_url` con error de validación aparece como problema del proyecto. | Cobertura y estados de herramienta (7.3 y 7.5) |

## Entregables

### 7.1 Línea base de calidad
- [x] Elegir tres proyectos de prueba: uno pequeño, uno mediano y uno con arquitectura compleja. Documentar su ruta y tamaño en `fases/E7-casos-de-prueba.md`.
- [x] Ejecutar el diagnóstico actual en los tres proyectos y guardar la salida (herramientas, evidencias, conclusiones y recomendaciones) como referencia de comparación. Salidas en `fases/E7-baseline/`.
- [x] Anotar en cada caso qué afirmaciones son incorrectas o no tienen evidencia. Ver `fases/E7-casos-de-prueba.md`.

### 7.2 Contexto de análisis compartido
- [x] Discovery ejecuta el escaneo una sola vez y guarda el resultado con su procedencia (herramienta, parámetros, agente). Implementado en `apps/api/src/agents/analysis-context.ts`.
- [x] Architecture recibe el inventario de Discovery y solo ejecuta herramientas que aún no tienen resultado. Las herramientas repetidas con los mismos argumentos se reutilizan.
- [x] Quality recibe inventario y estructura, sin repetir `scan_project` ni `analyze_module_structure`. Verificado en `fases/E7-tras-7.2/`: Quality solo ejecuta `detect_circular_dependencies`.
- [x] Cloud Advisor recibe el modelo arquitectónico consolidado (inventario + arquitectura).
- [x] El registro de ejecución muestra qué herramientas se reutilizaron y cuáles se ejecutaron (`toolLedger` en el resultado y evento `reutilizada` en la traza).

Pruebas unitarias: `apps/api/src/agents/analysis-context.test.ts` (4 casos, pasando).

Flujo objetivo:

```
Project Scanner MCP → Contexto compartido
                        ├─ Discovery  (inventario)
                        ├─ Architecture (usa inventario)
                        ├─ Quality    (usa inventario y estructura)
                        └─ Cloud Advisor (usa modelo consolidado)
                                    ↓
                              Informe final único
```

### 7.3 Evidence & Findings Engine
- [x] Crear el módulo que transforma resultados de herramientas en hallazgos estructurados. Implementado en `apps/api/src/evidence/findings-engine.ts` (determinista, sin modelo).
- [x] Definir el contrato común `ArchitectureFinding`. Se agregaron `kind` (`fact` | `inference`), `known` y `unknown` para registrar "lo que sabemos" y "lo que no sabemos":

```typescript
interface ArchitectureFinding {
  id: string;
  title: string;
  category: string;
  status: 'confirmed' | 'potential' | 'insufficient_data';
  severity: 'critical' | 'high' | 'medium' | 'low' | 'informational';
  description: string;
  evidence: { tool: string; file?: string; details: string }[];
  impact?: string;
  recommendation?: string;
  confidence: number; // 0 a 1, con regla de cálculo documentada
}
```

- [x] Regla: si `status` es `insufficient_data`, la severidad no puede ser mayor que `informational`.
- [x] Regla: un resultado vacío (`{}`, lista vacía) se clasifica como información insuficiente hasta que la cobertura demuestre lo contrario.
- [x] Regla: un error de ejecución de herramienta va al registro técnico (`technicalLog`), nunca a `findings`.
- [x] Separar en el modelo: **hecho observado** (`kind: fact`), **inferencia** (`kind: inference`, con evidencia) y **recomendación** (campo `recommendation` del hallazgo).
- [x] Cada hallazgo registra "lo que sabemos" y "lo que no sabemos" cuando aplique.

Ejemplo esperado para `analyze_dependencies → {}`:

```
Título: Dependencias internas no determinadas
Estado: insufficient_data
Severidad: informational
Evidencia: analyze_dependencies → {} (lenguajes: Python, TypeScript)
Lo que sabemos: la herramienta no devolvió relaciones.
Lo que no sabemos: si existe acoplamiento entre módulos.
Acción: ampliar el análisis de imports y verificar la cobertura del analizador.
```

### 7.4 Reglas de razonamiento de los agentes
Las reglas están en `apps/api/src/agents/reasoning-rules.ts` y se inyectan en el prompt de sistema de cada agente. Pruebas en `reasoning-rules.test.ts`.

- [x] **Discovery:** sin recomendaciones; no inferir tecnologías sin evidencia; indicar archivos que respaldan cada detección; excluir dependencias externas, builds y archivos generados de las métricas. (La exclusión real de archivos la aplica el escáner en 7.5; aquí queda como regla.)
- [x] **Architecture:** no confundir monorepo con monolito; no recomendar microservicios por defecto; toda recomendación debe incluir problema, evidencia, impacto, alternativa, ventajas, desventajas y condiciones de aplicación.
- [x] **Quality:** no interpretar resultados vacíos como ausencia de problemas; no confundir líneas de código con deuda técnica; no declarar riesgos críticos sin evidencia suficiente; no inventar porcentajes de mejora.
- [x] **Cloud Advisor:** no recomendar servicios incompatibles con la aplicación; no inventar precios; exponer región, supuestos y fecha de consulta; separar costos calculados de estimados. La fecha de consulta se pasa al agente.
- [x] **Supervisor:** recibe los hallazgos verificados (`formatFindingsForPrompt`) antes de consolidar, y conserva su estado al citarlos.
- [x] Permitir que el sistema concluya "no determinado", "no se recomienda cambiar" o "información insuficiente". Está en las reglas de todos los agentes.

**Verificación (`fases/E7-tras-7.4/`):** las reglas están implementadas, pero no se cumplen en los informes. El modelo sigue calificando como "crítico" lo que es información insuficiente, recomienda migrar a microservicios sin justificación e incluye precios sin fuente. El detalle está en `E7-casos-de-prueba.md`. El cumplimiento requiere cambios fuera del prompt (ver opciones ahí).

### 7.5 Mejoras en herramientas MCP
En este orden:

- [x] `scan_project`: excluir `node_modules`, `.git`, `dist`, `build` y archivos generados. Ya estaba cubierto por la lista de directorios excluidos; se verificó que la salida no contiene `node_modules`.
- [x] `calculate_code_metrics`: separar líneas de código, comentarios y líneas vacías. Clasificación por línea, aproximada (ver limitaciones del sobre).
- [x] `analyze_dependencies`: informar lenguajes no soportados y omitidos. **Hecho:** TypeScript, JavaScript, Python, Java y C# (E9 · 9.2). Otros lenguajes se reportan como omitidos. Las cifras de las secciones de línea base son anteriores a este cambio.
- [x] `analyze_module_structure`: relaciones entre módulos a partir del grafo de imports (TypeScript y JavaScript).
- [~] `identify_architecture_patterns`: los patrones se clasifican como inferidos. **Pendiente:** confirmarlos con el contenido del código.
- [x] `detect_circular_dependencies`: informa lenguajes, archivos y cobertura.
- [x] `fetch_url`: valida la URL, agrega el protocolo cuando falta y devuelve un mensaje claro para rutas locales (`file://` o rutas absolutas).

Correcciones encontradas al implementar 7.5:
- El analizador de imports no reconocía `import { x } from "m"`, la forma más común en TypeScript. El grafo quedaba vacío en proyectos reales, y de ahí venía el `analyze_dependencies → {}` de la línea base.
- Los imports relativos se guardaban sin extensión y no coincidían con los archivos, así que los ciclos no podían detectarse. Ahora se resuelven a archivos existentes, incluidos `index.ts` y los imports ESM con `.js`.
- Las métricas no contaban `.tsx` ni `.jsx`.
- `scan_project` no detectaba lenguajes en proyectos sin manifiestos (caso BancoBogotaVscode: 21 archivos JS, `languages: []`). Ahora, sin manifiestos, usa las extensiones y marca `languageSource: 'file_extension'`; el hallazgo sale como `potential` con confianza 0.5 y "Lenguajes inferidos por extensiones".

Metadatos de cobertura en cada analizador (`apps/api/src/analysis/analyzers.ts`):

```json
{
  "status": "partial",
  "coverage": {
    "files_discovered": 194,
    "files_analyzed": 60,
    "files_skipped": 134,
    "skipped_reasons": { "unsupported_language": 134 },
    "languages": { "Java": 134, "TypeScript": 40, "JavaScript": 20 },
    "excluded_dirs": ["node_modules", "dist", "target"]
  },
  "limitations": ["Solo se analizan imports relativos de TypeScript y JavaScript."],
  "data": {}
}
```

Pruebas: `apps/api/src/analysis/analyzers.test.ts` (imports, ciclos, cobertura, exclusiones, separación de líneas y evidencia con sobre).

### 7.6 Cloud Advisor y comparación AWS
- [x] Verificar la disponibilidad de cada servicio con documentación vigente de AWS antes de recomendarlo. En la primera verificación (caso mediano) el modelo hizo 4 `fetch_url` sobre docs de AWS antes de recomendar. Si una página vino vacía (ECS Express Mode), lo dijo en el informe en vez de inventar detalles.
- [x] Quitar App Runner como recomendación para nuevos clientes. Confirmado en https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html (consultado 2026-12-21): no acepta clientes nuevos y AWS recomienda ECS Express Mode.
- [x] Comparar las alternativas que apliquen al proyecto. Verificado en `fases/E7-tras-7.6-deepseek-v4.1-flash/` (caso mediano): matriz con ECS Fargate, Lambda + API Gateway, ECS Express Mode y S3 + CloudFront, cada una con estado de verificación (VERIFICADA, PARCIALMENTE VERIFICADA, NO VERIFICADA).
- [x] Justificar el descarte de cada alternativa con una razón del proyecto. Verificado: el informe descarta App Runner por disponibilidad y Lambda por cold start de Spring Boot, con la fuente de cada afirmación.
- [x] No suponer que frontend y backend deben ir en el mismo servicio. Regla añadida.
- [x] No recomendar S3 para multimedia sin saber si el proyecto maneja archivos y su volumen. Regla añadida.
- [x] Registrar región, fecha de consulta y supuestos de uso. Ya estaba en las reglas de Cloud Advisor (`No inventes precios. Expón región, supuestos y fecha de consulta.`).

### 7.7 Informe unificado
- [x] Mantener los resultados individuales de cada agente y las trazas como registro interno. Se guardan en el historial y en la exportación markdown como bloque plegable "Registro interno de agentes".
- [x] Generar un solo documento con estas secciones (verificado en `fases/E7-7.7-deepseek-v4.1-flash/` en los tres casos: las 10 secciones aparecen en orden):
  1. Resumen ejecutivo
  2. Inventario tecnológico
  3. Arquitectura actual
  4. Fortalezas
  5. Hallazgos y riesgos (con estado y evidencia)
  6. Arquitecturas alternativas
  7. Comparación AWS
  8. Recomendación final
  9. Plan de acción
  10. Limitaciones del análisis
- [~] Eliminar las recomendaciones repetidas entre secciones. Regla en el Supervisor; en la verificación no se encontró repetición evidente, pero no se ha revisado sección por sección.
- Defecto del escáner en el caso de control `Backend-web-main`: `package.json` se mapeaba a JavaScript **y** a TypeScript, así que cualquier proyecto Node aparecía como TypeScript. El informe lo convirtió en la prioridad 1 ("inconsistencia TypeScript/JavaScript"), que era falsa. Corregido: TypeScript solo se detecta con `tsconfig.json` o con `typescript` declarado en `package.json`. Verificado en los cinco proyectos de prueba. Ejecución anterior guardada como `caso-control-backend-web-main.antes-del-fix-typescript.sse.txt`.
- Defecto encontrado en la verificación del caso complejo: el modelo escribió la llamada a herramienta en formato DSML nativo, el parser de `orchestrator.ts` no la reconocía y el Cloud Advisor terminó sin análisis (`caso-complejo-simulador-cobranza.antes-del-parser-dsml.sse.txt`). Corregido: `parseToolCallText` acepta DSML y tiene pruebas (`orchestrator.test.ts`). Tras la corrección, el caso complejo hace 5 consultas `fetch_url` y no contiene texto DSML.
- [x] Aplicar el mismo formato en el chat y en la exportación markdown. Ambos usan el mismo `finalReport`; la exportación lo muestra tal cual y los resultados de cada agente quedan en el registro plegable.

## Criterios de aceptación

Evidencia: ejecuciones en `E7-7.7-deepseek-v4.1-flash/` (pequeño, mediano y complejo, con el flujo final).

- [x] Los tres proyectos de prueba se analizan con el nuevo flujo y producen un informe único. Las tres ejecuciones tienen las 10 secciones en orden.
- [x] Discovery se ejecuta una vez por análisis; los demás agentes reutilizan su resultado. El ledger no tiene herramientas duplicadas: Arquitectura y Cloud Advisor solo ejecutan lo que Discovery no hizo.
- [x] `analyze_dependencies → {}` aparece como "información insuficiente", no como defecto del proyecto. Cubierto por pruebas unitarias del motor de hallazgos. Con alcance (archivos analizados > 0) y 0 relaciones se confirma como hecho dentro del alcance.
- [x] Un error de `fetch_url` aparece en el registro técnico y no en los hallazgos. Verificado en las tres ejecuciones (`technicalLog` con el 404; ningún hallazgo lo menciona).
- [x] Un proyecto con volumen de código, varios lenguajes o monorepo no genera riesgos automáticamente. Las tres ejecuciones tienen todos los hallazgos en severidad `informational`.
- [x] El informe no recomienda migrar FastAPI, separar repositorios ni adoptar microservicios sin un problema demostrado. En las ejecuciones, los microservicios aparecen como "no justificados" y la migración como "ninguna reestructuración requerida". FastAPI no aparece en los casos de prueba.
- [x] Las recomendaciones AWS no incluyen servicios que no aceptan clientes nuevos según la documentación vigente. App Runner no aparece en las tres ejecuciones finales.
- [x] Cada hallazgo indica estado, severidad, confianza y evidencia. Verificado en los 7, 7 y 7 hallazgos de las ejecuciones.
- [x] El informe incluye la sección de limitaciones con la cobertura de cada herramienta. Sección 10 generada en código.
- [x] Un proyecto pequeño bien estructurado recibe una conclusión de "arquitectura suficiente" cuando la evidencia lo respalda. Caso de control: `Programacion/Backends/Backend-web-main/Backend` (API Express, 14 archivos JS, capas config/controllers/middleware/models/routers). El informe concluye "mantener y formalizar el monolito modular por capas", sin microservicios y sin capa de servicios hasta que haya lógica que la justifique. Resultado en `fases/E7-caso-control-2-7.7-deepseek-v4.1-flash/caso-control-backend-web-main.sse.txt`. El control `video-game-api-project` (backend Python) no sirve para este criterio porque el backend no se analiza; queda como caso de limitación.

## Orden de ejecución

1. 7.1 Línea base (sirve para medir el resto)
2. 7.2 Contexto compartido
3. 7.3 Evidence & Findings Engine
4. 7.4 Reglas de prompts
5. 7.5 Herramientas MCP
6. 7.6 Cloud Advisor
7. 7.7 Informe unificado

## Cómo verificar

```bash
# Backend
cd apps/api && npx tsc && node dist/server.js

# Pruebas
cd apps/api && npx vitest run

# Diagnóstico de los tres casos de prueba
curl -X POST http://localhost:3000/api/diagnosis \
  -H "Content-Type: application/json" \
  -d '{"projectPath":"/ruta/al/proyecto"}'
```

Comparar cada salida con la línea base de 7.1 y marcar en `E7-casos-de-prueba.md` qué criterios se cumplen.

## Pendientes heredados

- [ ] Probar proyectos reales de Java, Python y .NET (E2).
- [ ] Decidir si se eliminan el `package.json`, `package-lock.json` y `node_modules/` de la raíz de `archmind-ai/`. No están relacionados con el MVP.

## Estado
`completado`
