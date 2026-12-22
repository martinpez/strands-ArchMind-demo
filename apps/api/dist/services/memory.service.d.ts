/**
 * Servicio de memoria por proyecto (E8 · 8.3 a 8.8).
 *
 * Almacena:
 * - projects: proyectos analizados o mencionados, con nombre, ruta y fechas de interacción.
 * - project_rules: reglas declaradas por el usuario o inferidas por proyecto (activas/inactivas).
 * - project_recommendations: recomendaciones previas de informes, vinculadas a un proyecto.
 */
export interface ProjectRow {
    id: number;
    name: string;
    displayName: string | null;
    path: string;
    firstInteraction: string;
    lastInteraction: string;
}
export interface ProjectRuleRow {
    id: number;
    projectId: number;
    text: string;
    sourceMessage: string | null;
    status: 'active' | 'inactive';
    isInferred: boolean;
    createdAt: string;
}
export interface ProjectRecommendationRow {
    id: number;
    projectId: number;
    recommendationText: string;
    diagnosisId: number | null;
    createdAt: string;
}
export declare class MemoryService {
    private db;
    constructor(dbPath?: string);
    private initTables;
    /**
     * Registra o actualiza un proyecto. Devuelve la fila del proyecto.
     */
    upsertProject(params: {
        name: string;
        projectPath: string;
        displayName?: string | null;
    }): ProjectRow;
    /** Devuelve todos los proyectos ordenados por última interacción. */
    getAllProjects(): ProjectRow[];
    /** Devuelve un proyecto por ID. */
    getProjectById(id: number): ProjectRow | undefined;
    /** Devuelve un proyecto por ruta. */
    getProjectByPath(projectPath: string): ProjectRow | undefined;
    /** Renombra (cambia el display_name) de un proyecto. */
    renameProject(id: number, displayName: string): boolean;
    /** Reglas activas de un proyecto. */
    getActiveRules(projectId: number): ProjectRuleRow[];
    /** Todas las reglas de un proyecto (activas e inactivas). */
    getAllRules(projectId: number): ProjectRuleRow[];
    /** Convierte los flags de SQLite (0/1) a boolean en las filas de reglas. */
    private normalizeRules;
    /** Agrega una regla a un proyecto. */
    addRule(params: {
        projectId: number;
        text: string;
        sourceMessage?: string | null;
        isInferred?: boolean;
    }): ProjectRuleRow;
    /** Cambia el estado de una regla (active/inactive). */
    setRuleStatus(ruleId: number, status: 'active' | 'inactive'): boolean;
    /** Borra una regla. */
    deleteRule(ruleId: number): boolean;
    /** Recomendaciones previas de un proyecto. */
    getRecommendations(projectId: number): ProjectRecommendationRow[];
    /** Guarda una recomendación previa de un informe. */
    addRecommendation(params: {
        projectId: number;
        recommendationText: string;
        diagnosisId?: number | null;
    }): number;
    /** Proyectos con actividad en una fecha dada (YYYY-MM-DD). */
    getProjectsByDate(date: string): ProjectRow[];
    close(): void;
}
export declare const memoryService: MemoryService;
