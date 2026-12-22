import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryService } from './memory.service';
import fs from 'fs';
import os from 'os';
import path from 'path';

let ms: MemoryService;
let testDb: string;

describe('MemoryService (E8 · 8.3 a 8.8)', () => {
  beforeEach(() => {
    testDb = path.join(os.tmpdir(), `archmind-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
    ms = new MemoryService(testDb);
  });

  afterEach(() => {
    ms.close();
    try {
      fs.unlinkSync(testDb);
    } catch {
      /* ignore */
    }
  });

  it('crea y recupera un proyecto', () => {
    const p = ms.upsertProject({ name: 'Mi App', projectPath: '/proyectos/mi-app' });

    expect(p.name).toBe('Mi App');
    expect(p.path).toBe('/proyectos/mi-app');
    expect(p.displayName).toBeNull();
    expect(p.firstInteraction).toBeDefined();
    expect(p.lastInteraction).toBeDefined();
  });

  it('actualiza un proyecto existente sin crear duplicado', () => {
    const p1 = ms.upsertProject({ name: 'Mi App', projectPath: '/proyectos/mi-app' });
    const p2 = ms.upsertProject({ name: 'Mi App v2', projectPath: '/proyectos/mi-app' });

    expect(p2.id).toBe(p1.id);
    expect(p2.name).toBe('Mi App v2');
    expect(p2.lastInteraction >= p1.lastInteraction).toBe(true);
  });

  it('devuelve todos los proyectos ordenados por última interacción', () => {
    const p1 = ms.upsertProject({ name: 'A', projectPath: '/a' });
    const p2 = ms.upsertProject({ name: 'B', projectPath: '/b' });

    const all = ms.getAllProjects();
    expect(all.length).toBe(2);
    expect(all[0].id).toBe(p2.id);
  });

  it('renombra un proyecto', () => {
    const p = ms.upsertProject({ name: 'Viejo', projectPath: '/viejo' });
    const ok = ms.renameProject(p.id, 'Nuevo');

    expect(ok).toBe(true);
    const p2 = ms.getProjectById(p.id);
    expect(p2?.displayName).toBe('Nuevo');
    expect(p2?.name).toBe('Viejo');
  });

  it('agrega y recupera reglas activas de un proyecto', () => {
    const p = ms.upsertProject({ name: 'Proyecto', projectPath: '/proyecto' });

    const r1 = ms.addRule({ projectId: p.id, text: 'No usar EC2', sourceMessage: 'usuario dijo no ec2' });
    const r2 = ms.addRule({ projectId: p.id, text: 'No usar S3', isInferred: true });

    const active = ms.getActiveRules(p.id);
    expect(active.length).toBe(2);
    expect(active.map((r) => r.text)).toContain('No usar EC2');
    expect(active.map((r) => r.text)).toContain('No usar S3');
    expect(active.find((r) => r.text === 'No usar S3')?.isInferred).toBe(true);
    expect(r1.sourceMessage).toBe('usuario dijo no ec2');
  });

  it('cambia el estado de una regla a inactive y ya no aparece en activas', () => {
    const p = ms.upsertProject({ name: 'Proyecto', projectPath: '/proyecto2' });
    const r = ms.addRule({ projectId: p.id, text: 'Regla temporal' });

    expect(ms.getActiveRules(p.id).length).toBe(1);
    const ok = ms.setRuleStatus(r.id, 'inactive');
    expect(ok).toBe(true);
    expect(ms.getActiveRules(p.id).length).toBe(0);
    expect(ms.getAllRules(p.id).length).toBe(1);
    expect(ms.getAllRules(p.id)[0].status).toBe('inactive');
  });

  it('borra una regla', () => {
    const p = ms.upsertProject({ name: 'Proyecto', projectPath: '/proyecto3' });
    const r = ms.addRule({ projectId: p.id, text: 'Regla para borrar' });

    const ok = ms.deleteRule(r.id);
    expect(ok).toBe(true);
    expect(ms.getAllRules(p.id).length).toBe(0);
  });

  it('guarda y recupera recomendaciones de un proyecto', () => {
    const p = ms.upsertProject({ name: 'Proyecto', projectPath: '/proyecto4' });

    const id1 = ms.addRecommendation({
      projectId: p.id,
      recommendationText: 'Usar ECS Fargate',
      diagnosisId: 10,
    });
    const id2 = ms.addRecommendation({
      projectId: p.id,
      recommendationText: 'Usar S3 + CloudFront',
    });

    const recs = ms.getRecommendations(p.id);
    expect(recs.length).toBe(2);
    expect(recs.map((r) => r.recommendationText)).toContain('Usar ECS Fargate');
    expect(recs.map((r) => r.recommendationText)).toContain('Usar S3 + CloudFront');
    expect(recs.find((r) => r.id === id1)?.diagnosisId).toBe(10);
  });

  it('encuentra proyectos por fecha de última interacción', () => {
    const p1 = ms.upsertProject({ name: 'Hoy', projectPath: '/hoy' });

    const p2 = ms.upsertProject({ name: 'Ayer', projectPath: '/ayer' });
    const db = (ms as any).db;
    db.prepare('UPDATE projects SET last_interaction = ? WHERE id = ?').run('2026-12-20T10:00:00.000Z', p2.id);

    const today = new Date().toISOString().slice(0, 10);
    const found = ms.getProjectsByDate(today);
    expect(found.map((p) => p.id)).toContain(p1.id);
    expect(found.map((p) => p.id)).not.toContain(p2.id);
  });

  it('getProjectsByDate devuelve vacío cuando no hay coincidencias', () => {
    ms.upsertProject({ name: 'Proyecto', projectPath: '/proyecto5' });
    const found = ms.getProjectsByDate('2020-01-01');
    expect(found.length).toBe(0);
  });
});
