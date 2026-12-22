/**
 * Servicio de persistencia local para historial de análisis.
 * Almacena en SQLite los análisis previos del proyecto.
 */
export declare class HistoryService {
    private db;
    constructor();
    private initTables;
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
    }): number;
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
    }>;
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
    }>;
    close(): void;
}
export declare const historyService: HistoryService;
