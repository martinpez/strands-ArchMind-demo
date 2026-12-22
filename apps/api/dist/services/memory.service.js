"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.memoryService = exports.MemoryService = void 0;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const DB_PATH = path_1.default.join(__dirname, '../../data/history.sqlite');
class MemoryService {
    db;
    constructor(dbPath) {
        const resolvedPath = dbPath ?? DB_PATH;
        const dataDir = path_1.default.dirname(resolvedPath);
        if (!fs_1.default.existsSync(dataDir)) {
            fs_1.default.mkdirSync(dataDir, { recursive: true });
        }
        this.db = new better_sqlite3_1.default(resolvedPath);
        this.initTables();
    }
    initTables() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        display_name TEXT,
        project_path TEXT NOT NULL UNIQUE,
        first_interaction TEXT NOT NULL,
        last_interaction TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS project_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        source_message TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        is_inferred INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS project_recommendations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        recommendation_text TEXT NOT NULL,
        diagnosis_id INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_project_rules_project ON project_rules(project_id, status);
      CREATE INDEX IF NOT EXISTS idx_project_recommendations_project ON project_recommendations(project_id);
    `);
    }
    /**
     * Registra o actualiza un proyecto. Devuelve la fila del proyecto.
     */
    upsertProject(params) {
        const now = new Date().toISOString();
        const existing = this.db.prepare('SELECT id, name, display_name, project_path, first_interaction, last_interaction FROM projects WHERE project_path = ?').get(params.projectPath);
        if (existing) {
            this.db.prepare('UPDATE projects SET last_interaction = ?, name = ?, display_name = COALESCE(?, display_name) WHERE id = ?').run(now, params.name, params.displayName ?? null, existing.id);
            return this.getProjectById(existing.id);
        }
        const stmt = this.db.prepare(`INSERT INTO projects (name, display_name, project_path, first_interaction, last_interaction)
       VALUES (?, ?, ?, ?, ?)`);
        const result = stmt.run(params.name, params.displayName ?? null, params.projectPath, now, now);
        return this.getProjectById(result.lastInsertRowid);
    }
    /** Devuelve todos los proyectos ordenados por última interacción. */
    getAllProjects() {
        const rows = this.db.prepare(`
      SELECT id, name, display_name AS displayName, project_path AS path, first_interaction AS firstInteraction, last_interaction AS lastInteraction
      FROM projects
      ORDER BY last_interaction DESC
    `).all();
        return rows;
    }
    /** Devuelve un proyecto por ID. */
    getProjectById(id) {
        const row = this.db.prepare(`
      SELECT id, name, display_name AS displayName, project_path AS path, first_interaction AS firstInteraction, last_interaction AS lastInteraction
      FROM projects WHERE id = ?
    `).get(id);
        return row;
    }
    /** Devuelve un proyecto por ruta. */
    getProjectByPath(projectPath) {
        const row = this.db.prepare(`
      SELECT id, name, display_name AS displayName, project_path AS path, first_interaction AS firstInteraction, last_interaction AS lastInteraction
      FROM projects WHERE project_path = ?
    `).get(projectPath);
        return row;
    }
    /** Renombra (cambia el display_name) de un proyecto. */
    renameProject(id, displayName) {
        const result = this.db.prepare('UPDATE projects SET display_name = ?, last_interaction = ? WHERE id = ?').run(displayName, new Date().toISOString(), id);
        return (result.changes ?? 0) > 0;
    }
    /** Reglas activas de un proyecto. */
    getActiveRules(projectId) {
        return this.normalizeRules(this.db.prepare(`
        SELECT id, project_id AS projectId, text, source_message AS sourceMessage,
               status, is_inferred AS isInferred, created_at AS createdAt
        FROM project_rules WHERE project_id = ? AND status = 'active'
        ORDER BY created_at DESC
      `).all(projectId));
    }
    /** Todas las reglas de un proyecto (activas e inactivas). */
    getAllRules(projectId) {
        return this.normalizeRules(this.db.prepare(`
        SELECT id, project_id AS projectId, text, source_message AS sourceMessage,
               status, is_inferred AS isInferred, created_at AS createdAt
        FROM project_rules WHERE project_id = ?
        ORDER BY status DESC, created_at DESC
      `).all(projectId));
    }
    /** Convierte los flags de SQLite (0/1) a boolean en las filas de reglas. */
    normalizeRules(rows) {
        return rows.map((r) => ({
            ...r,
            isInferred: Number(r.isInferred) === 1,
        }));
    }
    /** Agrega una regla a un proyecto. */
    addRule(params) {
        const stmt = this.db.prepare(`INSERT INTO project_rules (project_id, text, source_message, status, is_inferred)
       VALUES (?, ?, ?, 'active', ?)`);
        const result = stmt.run(params.projectId, params.text, params.sourceMessage ?? null, params.isInferred ? 1 : 0);
        const row = this.db.prepare(`
      SELECT id, project_id AS projectId, text, source_message AS sourceMessage,
             status, is_inferred AS isInferred, created_at AS createdAt
      FROM project_rules WHERE id = ?
    `).get(result.lastInsertRowid);
        return row;
    }
    /** Cambia el estado de una regla (active/inactive). */
    setRuleStatus(ruleId, status) {
        const result = this.db.prepare('UPDATE project_rules SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), ruleId);
        return (result.changes ?? 0) > 0;
    }
    /** Borra una regla. */
    deleteRule(ruleId) {
        const result = this.db.prepare('DELETE FROM project_rules WHERE id = ?').run(ruleId);
        return (result.changes ?? 0) > 0;
    }
    /** Recomendaciones previas de un proyecto. */
    getRecommendations(projectId) {
        return this.db.prepare(`
      SELECT id, project_id AS projectId, recommendation_text AS recommendationText,
             diagnosis_id AS diagnosisId, created_at AS createdAt
      FROM project_recommendations WHERE project_id = ?
      ORDER BY created_at DESC
    `).all(projectId);
    }
    /** Guarda una recomendación previa de un informe. */
    addRecommendation(params) {
        const stmt = this.db.prepare(`INSERT INTO project_recommendations (project_id, recommendation_text, diagnosis_id)
       VALUES (?, ?, ?)`);
        const result = stmt.run(params.projectId, params.recommendationText, params.diagnosisId ?? null);
        return result.lastInsertRowid;
    }
    /** Proyectos con actividad en una fecha dada (YYYY-MM-DD). */
    getProjectsByDate(date) {
        const start = `${date}T00:00:00.000Z`;
        const end = `${date}T23:59:59.999Z`;
        const rows = this.db.prepare(`
      SELECT id, name, display_name AS displayName, project_path AS path, first_interaction AS firstInteraction, last_interaction AS lastInteraction
      FROM projects
      WHERE last_interaction >= ? AND last_interaction <= ?
      ORDER BY last_interaction DESC
    `).all(start, end);
        return rows;
    }
    close() {
        this.db.close();
    }
}
exports.MemoryService = MemoryService;
exports.memoryService = new MemoryService();
//# sourceMappingURL=memory.service.js.map