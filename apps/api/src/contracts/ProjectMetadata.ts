// Contrato normalizado que devuelve el Project Scanner MCP.
// Independientemente del lenguaje, todos los detectores deben cumplir esta forma.
export interface ProjectMetadata {
  name: string;
  path: string;
  languages: string[];          // ej. ["TypeScript", "JavaScript"]
  languageSource?: 'manifest' | 'file_extension'; // origen de languages (E7 · 7.5)
  frameworks: string[];         // ej. ["NestJS", "Angular"]
  databases: string[];          // ej. ["PostgreSQL"]
  infrastructure: string[];     // ej. ["Docker", "Kubernetes"]
  components: Component[];
  relationships: Relationship[];
  manifests: Manifest[];        // archivos de configuración encontrados
  scannedAt: string;            // ISO timestamp
}

export interface Component {
  name: string;
  type: 'frontend' | 'api' | 'worker' | 'database' | 'ui' | 'other';
  technology: string;
  path: string;
}

export interface Relationship {
  from: string;   // nombre del componente origen
  to: string;     // nombre del componente destino
  type: string;   // ej. "HTTP REST", "gRPC", "message queue", "shared DB"
}

export interface Manifest {
  file: string;       // ruta relativa
  type: string;       // ej. "package.json", "pom.xml", "requirements.txt"
  language: string;   // lenguaje asociado
}