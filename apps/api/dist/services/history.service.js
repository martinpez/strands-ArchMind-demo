"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.historyService = exports.HistoryService = void 0;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const DB_PATH = path_1.default.join(__dirname, '../../data/history.sqlite');
/**
 * Servicio de persistencia local para historial de análisis.
 * Almacena en SQLite los análisis previos del proyecto.
 */
class HistoryService {
    db;
    constructor() {
        // Asegurar que el directorio data exista
        const dataDir = path_1.default.dirname(DB_PATH);
        if (!fs_1.default.existsSync(dataDir)) {
            fs_1.default.mkdirSync(dataDir, { recursive: true });
        }
        this.db = new better_sqlite3_1.default(DB_PATH);
        this.initTables();
    }
    initTables() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS analyses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_path TEXT NOT NULL,
        project_name TEXT,
        languages TEXT,
        frameworks TEXT,
        databases TEXT,
        infrastructure TEXT,
        diagnosis_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
    }
    /**
     * Guarda un análisis en el historial.
     */
    saveAnalysis(analysis) {
        const stmt = this.db.prepare(`
      INSERT INTO analyses (project_path, project_name, languages, frameworks, databases, infrastructure, diagnosis_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
        const result = stmt.run(analysis.projectPath, analysis.projectName ?? '', JSON.stringify(analysis.languages), JSON.stringify(analysis.frameworks), JSON.stringify(analysis.databases), JSON.stringify(analysis.infrastructure), analysis.diagnosisJson, new Date().toISOString());
        return result.lastInsertRowid;
    }
    /**
     * Obtiene todos los análisis previos (más recientes primero).
     */
    getAllAnalyses() {
        const rows = this.db.prepare(`
      SELECT id, project_path, project_name, languages, frameworks, databases, infrastructure, created_at
      FROM analyses
      ORDER BY created_at DESC
    `).all();
        return rows.map(r => ({
            id: r.id,
            projectPath: r.project_path,
            projectName: r.project_name,
            languages: JSON.parse(r.languages),
            frameworks: JSON.parse(r.frameworks),
            databases: JSON.parse(r.databases),
            infrastructure: JSON.parse(r.infrastructure),
            createdAt: r.created_at,
        }));
    }
    /**
     * Obtiene un análisis por ID.
     */
    getAnalysisById(id) {
        const rows = this.db.prepare(`
      SELECT id, project_path, languages, frameworks, databases, infrastructure, diagnosis_json, created_at
      FROM analyses
      WHERE id = ?
    `).all(id);
        return rows.map(r => ({
            id: r.id,
            projectPath: r.project_path,
            languages: JSON.parse(r.languages),
            frameworks: JSON.parse(r.frameworks),
            databases: JSON.parse(r.databases),
            infrastructure: JSON.parse(r.infrastructure),
            diagnosisJson: r.diagnosis_json,
            createdAt: r.created_at,
        }));
    }
    close() {
        this.db.close();
    }
}
exports.HistoryService = HistoryService;
exports.historyService = new HistoryService();
//# sourceMappingURL=history.service.js.map