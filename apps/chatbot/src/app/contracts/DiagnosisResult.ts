export interface DiagnosisResult {
  discovery: string;
  architecture: string;
  quality: string;
  cloudAdvisor: string;
  finalReport: string;
}

export interface HistoryEntry {
  id: number;
  projectPath: string;
  projectName: string;
  languages: string[];
  frameworks: string[];
  databases: string[];
  infrastructure: string[];
  createdAt: string;
}