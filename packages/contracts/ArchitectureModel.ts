// Modelo intermedio que enriquece el metadata con hallazgos del análisis.
export interface ArchitectureModel extends ProjectMetadata {
  patterns: string[];             // ej. ["monolito modular", "capas", "hexagonal"]
  risks: ArchitectureRisk[];
  strengths: string[];
  opportunities: string[];
  assessment: {
    score: number;                // 0-100
    summary: string;
  };
}

export interface ArchitectureRisk {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence: string[];             // rutas de archivo o líneas que lo respaldan
  recommendation: string;
}