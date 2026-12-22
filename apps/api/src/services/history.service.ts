import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(__dirname, '../../data/history.sqlite');

/**
 * Servicio de persistencia local para historial de análisis.
 * Almacena en SQLite los análisis previos del proyecto.
 */
export class HistoryService {
  private db: Database.Database;

  constructor() {
    // Asegurar que el directorio data exista
    const dataDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(DB_PATH);
    this.initTables();
  }

  private initTables(): void {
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
  saveAnalysis(analysis: {
    projectPath: string;
    projectName?: string;
    languages: string[];
    frameworks: string[];
    databases: string[];
    infrastructure: string[];
    diagnosisJson: string;
  }): number {
    const stmt = this.db.prepare(`
      INSERT INTO analyses (project_path, project_name, languages, frameworks, databases, infrastructure, diagnosis_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      analysis.projectPath,
      analysis.projectName ?? '',
      JSON.stringify(analysis.languages),
      JSON.stringify(analysis.frameworks),
      JSON.stringify(analysis.databases),
      JSON.stringify(analysis.infrastructure),
      analysis.diagnosisJson,
      new Date().toISOString()
    );
    return result.lastInsertRowid as number;
  }

  /**
   * Obtiene todos los análisis previos (más recientes primero).
   */
  getAllAnalyses(): Array<{
    id: number;
    projectPath: string;
    projectName: string;
    languages: string[];
    frameworks: string[];
    databases: string[];
    infrastructure: string[];
    createdAt: string;
  }> {
    const rows = this.db.prepare(`
      SELECT id, project_path, project_name, languages, frameworks, databases, infrastructure, created_at
      FROM analyses
      ORDER BY created_at DESC
    `).all() as Array<{
      id: number;
      project_path: string;
      project_name: string;
      languages: string;
      frameworks: string;
      databases: string;
      infrastructure: string;
      created_at: string;
    }>;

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
  getAnalysisById(id: number): Array<{
    id: number;
    projectPath: string;
    languages: string[];
    frameworks: string[];
    databases: string[];
    infrastructure: string[];
    diagnosisJson: string;
    createdAt: string;
  }> {
    const rows = this.db.prepare(`
      SELECT id, project_path, languages, frameworks, databases, infrastructure, diagnosis_json, created_at
      FROM analyses
      WHERE id = ?
    `).all(id) as Array<{
      id: number;
      project_path: string;
      languages: string;
      frameworks: string;
      databases: string;
      infrastructure: string;
      diagnosis_json: string;
      created_at: string;
    }>;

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

  close(): void {
    this.db.close();
  }
}

export const historyService = new HistoryService();