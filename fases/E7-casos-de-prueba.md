# E7 — Casos de prueba y línea base

Casos de referencia para comparar el diagnóstico antes y después de E7. Las salidas originales están en `fases/E7-baseline/` (eventos SSE de `POST /api/diagnosis/stream`), tomadas con el código previo a los cambios de E7.

## Casos

| # | Tipo | Ruta | Archivos (sin node_modules, .git, target, dist) | Contenido |
|---|------|------|--------------------------------------------------|-----------|
| 1 | Pequeño | `/home/appex/Documents/CDS/BancoBogotaVscode` | 44 | HTML y JavaScript sin manifiestos (sin `package.json` ni `pom.xml`) |
| 2 | Mediano | `/home/appex/Documents/CDS/JAVA + SpringBoot/EcommerAwra/ecomerceAwra` | 403 | Aplicación Java con Spring Boot y frontend |
| 3 | Complejo | `/home/appex/Documents/CDS/simulador-cobranza-banco-bogota` | 1197 | Repositorio con varios módulos (cálculos, carga de datos, navegación, validaciones SOX, documentación) |

Estos casos no son proyectos del repositorio ArchMind. Se analizan sin modificarlos.

## Línea base (código previo a E7)

Estado de cada ejecución. Las salidas están en `fases/E7-baseline/`. Las tres terminaron con evento `final`, sin errores de backend.

| Caso | Archivo | Estado | Llamadas a herramientas | Errores de herramienta |
|------|---------|--------|-------------------------|------------------------|
| 1 | `caso-pequeno-BancoBogotaVscode.sse.txt` | completado | 15 | 1 (`fetch_url` con `file://`) |
| 2 | `caso-mediano-ecomerceAwra.sse.txt` | completado | 15 | 0 |
| 3 | `caso-complejo-simulador-cobranza.sse.txt` | completado | 15 | 1 (`fetch_url` con `file://`) |

Cada caso ejecuta 15 llamadas porque Discovery, Arquitectura y Calidad repiten el trabajo. En los tres, `scan_project` se llama 3 veces y `analyze_module_structure` entre 3 y 4 veces.

### Ejecución tras 7.2 (`fases/E7-tras-7.2/`)

Las dos primeras ejecuciones tras 7.2 no son válidas: LM Studio estaba apagado y el proveedor devolvió `Error del modelo: desconocido`. La tercera, con el modelo cargado, sí es válida. Solo se compara esa ejecución.

| Caso | Llamadas (antes → después) | Reutilizadas | Errores de herramienta | Errores del modelo | Informes con contenido |
|------|----------------------------|--------------|------------------------|--------------------|------------------------|
| 1 Pequeño | 15 → 6 | 0 | 0 | no | sí (4 agentes + final) |
| 2 Mediano | 15 → 6 | 0 | 0 | no | sí |
| 3 Complejo | 15 → 6 | 0 | 1 (`fetch_url` con `file://`) | no | sí |

Lectura de los resultados:
- `scan_project` ya no se repite: Discovery lo ejecuta una vez y los demás agentes no lo llaman.
- Quality ya no repite `analyze_module_structure`. Solo ejecuta `detect_circular_dependencies`.
- Cero reutilizaciones: con el resultado en el prompt, el modelo no volvió a pedir las herramientas. La rama de reutilización solo se probó con las pruebas unitarias (`analysis-context.test.ts`), no en una ejecución real.
- Architecture y Cloud Advisor no ejecutaron herramientas. Su análisis depende del inventario de Discovery. Hay que vigilar si la calidad del informe baja por eso.
- El error de `fetch_url` con `file://` sigue en el caso complejo. Se corrige en 7.5.

## Conteo de archivos: informe frente a sistema de archivos

El informe declara menos archivos que los que existen en disco. Hay que verificar si el escáner excluye archivos legítimos o si el conteo del informe es incorrecto.

| Caso | Archivos en disco* | Archivos en el informe | Líneas en el informe |
|------|--------------------|------------------------|----------------------|
| 1 | 44 | 10 | 1681 |
| 2 | 403 | 193 | ~12.004 |
| 3 | 1197 | 481 | ~150K |

\* Excluyendo `node_modules`, `.git`, `dist` y `target`.

## Afirmaciones a revisar en cada caso

Para cada informe, anotar las afirmaciones que sean incorrectas, no tengan evidencia o confundan limitaciones con problemas. Usar la clasificación de E7 (hecho, inferencia, recomendación, información insuficiente).

| Caso | Afirmación | Clasificación esperada | Problema observado |
|------|------------|------------------------|--------------------|
| 1 | "Bajo acoplamiento externo" a partir de `analyze_dependencies → {}` | información insuficiente | El resultado vacío se interpreta como ausencia de dependencias (problema 6 de E7). |
| 1 | "Riesgo crítico": tecnología desconocida y "sin pruebas ni CI/CD" | información insuficiente | Son ausencias en el escaneo, no problemas demostrados. |
| 1 | "Sin documentación técnica" | no verificado | El informe no revisó los archivos de documentación de la carpeta. |
| 1 | Conteo de 10 archivos y 1681 líneas | hecho incorrecto | En disco hay 44 archivos. Cobertura del escáner. |
| 1 | Llamada `fetch_url` con `file:///…/package.json` | error de herramienta | El modelo usó una herramienta de red para leer un archivo local; el error debe ir al registro técnico. |
| 1 | Carpetas `dbCodigo`, `scripts` y capas asignadas | inferencia sin evidencia | La estructura inferida no tiene un análisis de archivos que la respalde. |
| 2 | "Infraestructura DevOps moderna: Docker + GitHub Actions en `.github` y `.mvn`" | hecho mal interpretado | `.mvn` es el wrapper de Maven, no configuración de Docker. |
| 2 | "Permite despliegues independientes" | recomendación sin problema | El informe presenta la separación frontend/backend como fortaleza sin demostrar necesidad. |
| 2 | "Monolito modular potencial" por frontend y backend en el mismo repositorio | riesgo sin evidencia | Es el caso de monorepo que E7 pide no tratar como riesgo. |
| 2 | "Base de datos desconocida" como riesgo crítico | información insuficiente | `databases: []` indica falta de detección, no ausencia de base de datos. Debe marcarse como limitación. |
| 2 | "Directorios sin clasificación... falta de documentación" | inferencia sin evidencia | `layer: unknown` no prueba falta de documentación. |
| 3 | "Fecha de análisis: 2024-01-XX" | dato inventado | La fecha real es 2026-12-15. |
| 3 | "Riesgo alto de incompatibilidades entre versiones" a partir de `analyze_dependencies` vacío | información insuficiente | Mismo problema que el caso 1. |
| 3 | "Integración poliglot sin contratos claros" y "deuda técnica" | inferencia sin evidencia | No hubo análisis de imports ni de llamadas entre JavaScript y Python. |
| 3 | "Riesgo de duplicación de código entre módulos" | inferencia sin evidencia | No se ejecutó ninguna herramienta de duplicación. |
| 3 | "Solo 2 de los 20+ módulos tienen capa identificada" | hecho parcial | Depende de `analyze_module_structure`, que no detecta relaciones entre módulos. |

## Criterios de comparación

Después de E7, cada caso debe cumplir los criterios de aceptación de `E7-evidencia-y-consolidacion.md`. Anotar aquí el resultado:

| Criterio | Caso 1 | Caso 2 | Caso 3 |
|----------|--------|--------|--------|
| Discovery se ejecuta una vez | — | — | — |
| Resultados vacíos marcados como información insuficiente | — | — | — |
| Errores de herramientas fuera de los hallazgos | — | — | — |
| Sin riesgos generados por volumen de código o monorepo | — | — | — |
| Sin migraciones no justificadas | — | — | — |
| Recomendaciones AWS verificadas | — | — | — |
| Informe único con limitaciones | — | — | — |

## Ejecución tras 7.4 (`fases/E7-tras-7.4/`)

Ejecución válida: los tres casos terminaron con informe final, sin errores del modelo. Se revisaron los informes contra las afirmaciones anotadas en la línea base.

| Caso | Llamadas | Errores de `fetch_url` | Resultado |
|------|----------|------------------------|-----------|
| 1 Pequeño | 7 | 1 | Ver hallazgos abajo |
| 2 Mediano | 9 | 2 | Ver hallazgos abajo |
| 3 Complejo | 8 | 1 | Ver hallazgos abajo |

### Afirmaciones que siguen apareciendo

| Caso | Afirmación en el informe | Regla que incumple | Estado |
|------|--------------------------|--------------------|--------|
| 1 | "Tecnología indeterminada: 🔴 Crítico" | Información insuficiente no es riesgo crítico | No cumple |
| 1 | "Riesgos críticos" a partir de la falta de lenguaje | Riesgo crítico sin evidencia | No cumple |
| 1 | Precios en USD por hora y mes | No inventar precios | No cumple |
| 1 | "App Runner ✅ Recomendado si es web/API moderna" | Servicio no verificado (7.6) | No cumple |
| 2 | "Debilidades críticas: base de datos no identificada" | Información insuficiente no es riesgo crítico | No cumple |
| 2 | "Migrar a microservicios si escala" como recomendación | Migración sin problema demostrado | No cumple |
| 2 | Costos "$150-300/mes" sin fuente | No inventar precios | No cumple |
| 3 | "Riesgo crítico" por acoplamiento inferido de la falta de análisis | Riesgo crítico sin evidencia | No cumple |
| 3 | "Crear un plan de migración a microservicios" | Migración sin justificar | No cumple |
| 3 | "App Runner: Recomendado principal" | Servicio no verificado (7.6) | No cumple |

### Conclusión

Las reglas de 7.4 están en el código y tienen pruebas, pero en la práctica el modelo no las sigue. El informe final no usa los hallazgos verificados: el motor dice "información insuficiente, informativa" y el texto dice "crítico". Ajustar más el prompt no basta con el modelo actual.

Opciones para resolverlo:
1. Generar la sección de riesgos desde el motor de hallazgos, de forma determinista, y dejar que el modelo solo redacte alrededor de ella. Es el punto natural de 7.7.
2. Validar el informe después de generarlo: marcar o quitar frases prohibidas ("crítico" sin hallazgo confirmado, "migrar a microservicios", cifras de precio sin fuente).
3. Sustituir precios por valores del motor de precios (E5) y no dejar al modelo cifras propias.

## Ejecución con otro modelo (`fases/E7-opencode-deepseek-v4.1-flash/`)

Mismo código que la ejecución tras 7.4, cambiando solo el modelo: `deepseek-v4.1-flash` vía OpenCode Go en lugar de `qwen3.5-9b` local. Los tres casos terminaron sin errores del modelo.

| Caso | Llamadas | Errores de `fetch_url` | Menciones "crítico" | Menciones "App Runner" | Menciones "microservicio" | Cifras USD |
|------|----------|------------------------|---------------------|------------------------|---------------------------|------------|
| 1 Pequeño | 11 | 2 (HTTP 404) | 6 | 20 | 3 | 15 |
| 2 Mediano | 19 | 0 | 5 | 35 | 3 | 25 |
| 3 Complejo | 7 | 0 | 8 | 27 | 1 | 4 |

Comparado con la ejecución local tras 7.4:

| Afirmación | Local (qwen3.5-9b) | DeepSeek v4.1 flash |
|------------|--------------------|---------------------|
| Precios sin fuente | Sí (p. ej. "$150-300/mes") | No: las cifras vienen de `fetch_url` a las páginas de precios de AWS y se calculan con fórmulas visibles |
| App Runner como recomendación principal | Sí | No: consulta la documentación de AWS, que indica que App Runner dejó de aceptar clientes nuevos el 30/04/2026, y recomienda ECS Express Mode |
| Migración a microservicios sin justificar | Sí, en mediano y complejo | Mucho menos (1 a 3 menciones) |
| "Riesgo crítico" sin evidencia | Sí | Sí: sigue etiquetando como "crítico" un análisis que faltó ("Sin visibilidad de dependencias (CRÍTICO)") |
| Resultado vacío leído como ausencia | Sí | Parcial: distingue "sin visibilidad", pero lo califica como crítico |

Observaciones:
- Las llamadas a `fetch_url` cambian de naturaleza: ahora consultan documentación real de AWS. Los 404 del caso pequeño y las URLs incorrectas son un problema de 7.5.
- El informe del caso complejo incluye una "nota de transparencia" en la que el modelo reconoce haber atribuido a `fetch_url` contenido que no provenía de esa herramienta en una respuesta anterior. Hay que revisarlo antes de dar por buena la trazabilidad de las cifras.
- La inflación de severidad ("crítico") persiste con el modelo más fuerte. Eso apunta a las reglas o al formato del informe, no solo al modelo. Es lo que atacaría 7.7 al generar la sección de riesgos desde el motor de hallazgos.
