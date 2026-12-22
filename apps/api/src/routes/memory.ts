import express from 'express';
import { historyService } from '../services/history.service';
import { memoryService } from '../services/memory.service';

const router = express.Router();

/**
 * GET /api/projects — Listar todos los proyectos con sus reglas activas.
 */
router.get('/projects', (_req, res) => {
  try {
    const projects = memoryService.getAllProjects();
    const result = projects.map((p) => ({
      ...p,
      activeRules: memoryService.getActiveRules(p.id),
    }));
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error obteniendo proyectos' });
  }
});

/**
 * GET /api/projects/:id/rules — Reglas de un proyecto (activas e inactivas).
 */
router.get('/projects/:id/rules', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'ID inválido' });
  }
  try {
    const project = memoryService.getProjectById(id);
    if (!project) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }
    res.json(memoryService.getAllRules(id));
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error obteniendo reglas' });
  }
});

/**
 * POST /api/projects/:id/rules — Agregar una regla a un proyecto.
 * Body: { text: string, sourceMessage?: string, isInferred?: boolean }
 */
router.post('/projects/:id/rules', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'ID inválido' });
  }
  const { text, sourceMessage, isInferred } = req.body ?? {};
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'text es requerido' });
  }
  try {
    const project = memoryService.getProjectById(id);
    if (!project) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }
    const rule = memoryService.addRule({
      projectId: id,
      text,
      sourceMessage: sourceMessage ?? null,
      isInferred: isInferred ?? false,
    });
    res.status(201).json(rule);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error agregando regla' });
  }
});

/**
 * PATCH /api/projects/:id/rules/:ruleId — Cambiar el estado de una regla (active/inactive).
 * Body: { status: 'active' | 'inactive' }
 */
router.patch('/projects/:id/rules/:ruleId', (req, res) => {
  const ruleId = parseInt(req.params.ruleId, 10);
  if (isNaN(ruleId)) {
    return res.status(400).json({ error: 'ID de regla inválido' });
  }
  const { status } = req.body ?? {};
  if (status !== 'active' && status !== 'inactive') {
    return res.status(400).json({ error: "status debe ser 'active' o 'inactive'" });
  }
  try {
    const ok = memoryService.setRuleStatus(ruleId, status);
    if (!ok) {
      return res.status(404).json({ error: 'Regla no encontrada' });
    }
    res.json({ message: `Regla ${status}` });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error cambiando estado de regla' });
  }
});

/**
 * DELETE /api/projects/:id/rules/:ruleId — Borrar una regla.
 */
router.delete('/projects/:id/rules/:ruleId', (req, res) => {
  const ruleId = parseInt(req.params.ruleId, 10);
  if (isNaN(ruleId)) {
    return res.status(400).json({ error: 'ID de regla inválido' });
  }
  try {
    const ok = memoryService.deleteRule(ruleId);
    if (!ok) {
      return res.status(404).json({ error: 'Regla no encontrada' });
    }
    res.json({ message: 'Regla eliminada' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error eliminando regla' });
  }
});

/**
 * PUT /api/projects/:id — Renombrar un proyecto (cambia display_name).
 * Body: { displayName: string }
 */
router.put('/projects/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'ID inválido' });
  }
  const { displayName } = req.body ?? {};
  if (typeof displayName !== 'string') {
    return res.status(400).json({ error: 'displayName es requerido' });
  }
  try {
    const ok = memoryService.renameProject(id, displayName);
    if (!ok) {
      return res.status(404).json({ error: 'Proyecto no encontrado' });
    }
    res.json({ message: 'Proyecto renombrado' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error renombrando proyecto' });
  }
});

/**
 * GET /api/memory/query — Consultas sobre memoria.
 * Parámetros:
 *   q: texto de la consulta (ej. "qué proyectos recordas de 2026-12-21",
 *      "qué no podía usar en proyecto X", "qué recomendaste para proyecto Y")
 *   date: fecha YYYY-MM-DD para filtrar proyectos por última interacción.
 *   projectId: ID del proyecto para filtrar reglas/recomendaciones de ese proyecto.
 */
router.get('/memory/query', (req, res) => {
  const { q, date, projectId } = req.query ?? {};

  try {
    if (date && typeof date === 'string') {
      const projects = memoryService.getProjectsByDate(date);
      res.json({
        type: 'projectsByDate',
        date,
        projects: projects.map((p) => ({
          ...p,
          activeRules: memoryService.getActiveRules(p.id),
        })),
      });
      return;
    }

    if (projectId && typeof projectId === 'string') {
      const id = parseInt(projectId, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'projectId inválido' });
      }
      const project = memoryService.getProjectById(id);
      if (!project) {
        return res.status(404).json({ error: 'Proyecto no encontrado' });
      }
      const rules = memoryService.getActiveRules(id);
      const recommendations = memoryService.getRecommendations(id);
      res.json({
        type: 'projectMemory',
        project,
        activeRules: rules,
        recommendations,
      });
      return;
    }

    if (q && typeof q === 'string') {
      const lower = q.toLowerCase();
      let response = '';

      // ¿Qué proyectos recordas de una fecha?
      const dateMatch = q.match(/(\d{4}-\d{2}-\d{2})/);
      if ((lower.includes('recordas') || lower.includes('recuerdas') || lower.includes('proyectos')) && dateMatch) {
        const projects = memoryService.getProjectsByDate(dateMatch[1]);
        if (projects.length === 0) {
          response = `No tengo registros de proyectos analizados el ${dateMatch[1]}.`;
        } else {
          response = `Proyectos con actividad el ${dateMatch[1]}:\n` + projects.map((p) => `- ${p.displayName || p.name} (${p.path})`).join('\n');
        }
        res.json({ type: 'queryByDate', query: q, date: dateMatch[1], projects, response });
        return;
      }

      // ¿Qué no podía usar en un proyecto? (reglas activas)
      if ((lower.includes('no podía usar') || lower.includes('no puedo usar') || lower.includes('prohibido') || lower.includes('no usar')) && lower.includes('proyecto')) {
        // Buscar proyectos cuyos nombres aparezcan en la consulta
        const projects = memoryService.getAllProjects();
        const matched = projects.filter((p) => lower.includes((p.displayName || p.name).toLowerCase()));
        if (matched.length === 0) {
          response = 'No encontré un proyecto que coincida con tu consulta. Dime el nombre del proyecto.';
        } else {
          const project = matched[0];
          const rules = memoryService.getActiveRules(project.id);
          if (rules.length === 0) {
            response = `No hay reglas activas registradas para el proyecto "${project.displayName || project.name}".`;
          } else {
            response = `Reglas activas para "${project.displayName || project.name}":\n` + rules.map((r) => `- ${r.text}`).join('\n');
          }
        }
        res.json({ type: 'queryRules', query: q, project: matched[0] ?? null, activeRules: matched[0] ? memoryService.getActiveRules(matched[0].id) : [], response });
        return;
      }

      // ¿Qué recomendaste para un proyecto?
      if ((lower.includes('recomendaste') || lower.includes('recomendación') || lower.includes('recomendaciones')) && lower.includes('proyecto')) {
        const projects = memoryService.getAllProjects();
        const matched = projects.filter((p) => lower.includes((p.displayName || p.name).toLowerCase()));
        if (matched.length === 0) {
          response = 'No encontré un proyecto que coincida con tu consulta. Dime el nombre del proyecto.';
        } else {
          const project = matched[0];
          const recommendations = memoryService.getRecommendations(project.id);
          if (recommendations.length === 0) {
            response = `No hay recomendaciones previas registradas para el proyecto "${project.displayName || project.name}".`;
          } else {
            response = `Recomendaciones previas para "${project.displayName || project.name}":\n` + recommendations.map((r) => `- ${r.recommendationText}`).join('\n');
          }
        }
        res.json({ type: 'queryRecommendations', query: q, project: matched[0] ?? null, recommendations: matched[0] ? memoryService.getRecommendations(matched[0].id) : [], response });
        return;
      }

      res.json({ type: 'unknown', query: q, response: 'No entendí la consulta. Puedes preguntar por proyectos de una fecha, reglas activas de un proyecto o recomendaciones previas.' });
      return;
    }

    res.status(400).json({ error: 'Parámetros inválidos. Usa q, date o projectId.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error procesando consulta de memoria' });
  }
});

export default router;
