# Fase E8 — Chat de orquestación y memoria por proyecto

## Objetivo
Convertir ArchMind en un chat con el modelo, sin pestañas de análisis o historial. Dentro de la conversación debe verse qué MCP están conectados, qué agentes trabajan y qué herramientas usan. Además debe recordar, por proyecto, las reglas y decisiones que el usuario indicó, y responder consultas sobre análisis previos.

Depende de E7 para que las recomendaciones tengan identificador y evidencia.

## Estado
`en curso` — 8.1, 8.2, 8.3, 8.4, 8.6, 8.7, 8.8 implementados y verificados por API. 8.5 parcialmente implementado (isInferred en reglas; falta flujo de "preguntar antes de convertir"). 8.2 pendiente de verificación en navegador.

## Referencia visual
Panel lateral con secciones de agentes, herramientas, MCP, expertos y memoria, como en la captura de referencia. Se mantienen las tarjetas MCP actuales de la barra lateral.

## Principios
- **Un solo flujo:** el usuario conversa; ArchMind decide si responde como asesor o lanza un diagnóstico.
- **Memoria explícita:** solo se guarda lo que el usuario dice o confirma. Una inferencia sobre el equipo se marca como tal y no se aplica sin confirmación.
- **Procedencia:** cada regla registra proyecto, fecha, mensaje de origen y si fue declarada o inferida.
- **Sin inventar registros:** si una consulta por fecha o proyecto no tiene resultados, la respuesta lo dice.

## Entregables

### 8.1 Chat único
- [x] Eliminar las pestañas "análisis" e "historial" de `apps/chatbot/src/app/components/chat/`.
- [x] Enviar al backend el historial reciente de la conversación (últimos N turnos, sin trazas) para que el modelo tenga contexto entre mensajes.
- [x] Mantener en el chat el estado de agentes y herramientas en vivo, y la traza colapsada bajo cada respuesta.
- [x] Conservar la exportación markdown como acción sobre un informe dentro del chat.

### 8.2 Detección de intención
- [x] Si el mensaje contiene una ruta local y pide un análisis (ej. "analiza", "diagnostica", "revisa el proyecto"), ejecutar el pipeline de diagnóstico del Supervisor y mostrar su progreso en el chat. Verificado por API con `BancoBogotaVscode`: 5 fases, 5 agentes, evento final con `reportId`.
- [x] Si contiene una ruta sin petición de análisis, o no contiene ruta, responder con el Asesor.
- [ ] Mostrar el informe final como mensaje del asistente, con las secciones por agente plegadas. Implementado en el front; falta verificarlo en el navegador.

### 8.3 Proyectos
- [x] Registrar cada proyecto analizado o mencionado con: nombre, ruta, fecha de la primera y última interacción.
- [x] Asignar un nombre legible (ej. "AWRA Proyecto") tomado de la carpeta o confirmado por el usuario. Permitir renombrar.
- [x] Persistir en SQLite (tabla `projects`).

### 8.4 Reglas y decisiones por proyecto
- [x] Guardar reglas declaradas por el usuario asociadas a un proyecto. Ejemplo: "No usar EC2 ni S3" para AWRA Proyecto.
- [x] Guardar cada regla con: texto, proyecto, fecha, mensaje de origen y estado (`activa`, `desactivada`).
- [x] Inyectar las reglas activas del proyecto en el contexto de Cloud Advisor y del Asesor. Las recomendaciones que las contradigan se descartan o se marcan como incompatibles.
- [x] Reglas declaradas por el usuario y preferencias inferidas se guardan en tabla `project_rules` con campo `is_inferred`.

### 8.5 Preferencias inferidas del equipo
- [~] Detectar patrones en las decisiones explícitas del usuario (ej. siempre descarta servicios administrados de AWS) y registrarlos como **inferencia**, con las evidencias que la respaldan. Campo `is_inferred` implementado en `project_rules`.
- [ ] Preguntar antes de convertir una inferencia en regla.

### 8.6 Recomendaciones previas
- [x] Guardar las recomendaciones de cada informe con su proyecto, fecha e identificador (de E7). Tabla `project_recommendations`.
- [x] Diferenciarlas de las reglas: una recomendación no obliga; una regla sí (tablas separadas).

### 8.7 Consultas sobre memoria
- [x] Responder preguntas como "¿qué no podía usar en AWRA Proyecto?" con las reglas activas de ese proyecto. Endpoint `GET /api/memory/query?q=...`.
- [x] Responder "¿qué proyectos recuerdas haber examinado el 17/12/2026?" con los registros de esa fecha. Endpoint `GET /api/memory/query?date=...`.
- [x] Si no hay registros, decirlo sin completar con suposiciones.

### 8.8 Gestión de memoria
- [x] Mostrar en la barra lateral las reglas del proyecto activo y su estado. Endpoint `GET /api/projects/:id/rules`.
- [x] Permitir desactivar, editar o borrar una regla desde el chat. Endpoints `PATCH /api/projects/:id/rules/:ruleId`, `DELETE /api/projects/:id/rules/:ruleId`.
- [x] Confirmar en el chat cada cambio de memoria. El chat devuelve un mensaje de estado al detectar una regla.

## Criterios de aceptación

- [ ] No hay pestañas de análisis ni historial; toda la interacción ocurre en el chat.
- [ ] Una pregunta de seguimiento usa el contexto de los mensajes anteriores.
- [ ] Una ruta con petición de análisis ejecuta el diagnóstico y muestra agentes y herramientas en vivo.
- [ ] La regla "no usar EC2 ni S3" se guarda para AWRA Proyecto y no para otros proyectos.
- [ ] En una conversación nueva, ArchMind recupera esa regla al preguntar por AWRA Proyecto.
- [ ] Cloud Advisor no recomienda EC2 ni S3 para ese proyecto mientras la regla esté activa.
- [ ] La consulta por fecha devuelve solo proyectos con registros en esa fecha.
- [ ] Una preferencia inferida aparece marcada como inferencia y no se aplica sin confirmación.
- [ ] Las reglas pueden desactivarse y el cambio queda registrado.

## Orden de ejecución

1. 8.1 Chat único (quitar pestañas, historial de conversación)
2. 8.2 Detección de intención
3. 8.3 Proyectos
4. 8.4 Reglas por proyecto
5. 8.7 Consultas sobre memoria
6. 8.6 Recomendaciones previas
7. 8.5 Preferencias inferidas
8. 8.8 Gestión de memoria

## Cómo verificar

```bash
# Backend
cd apps/api && npx tsc && node dist/server.js

# Front
cd apps/chatbot && npx ng serve --port 4200
```

Prueba manual en el chat:
1. "Para AWRA Proyecto no quiero usar EC2 ni S3." → confirma la regla.
2. Nueva conversación: "¿Qué no podía usar en AWRA Proyecto?" → responde con la regla.
3. "Recomiéndame un despliegue para AWRA Proyecto" → no propone EC2 ni S3.

## Estado
`en curso` — 8.1, 8.2, 8.3, 8.4, 8.6, 8.7, 8.8 implementados y verificados por API. 8.5 parcialmente implementado (isInferred en reglas; falta flujo de "preguntar antes de convertir"). 8.2 pendiente de verificación en navegador.
