export interface ProjectMetadata {
  name: string;
  path: string;
  languages: string[];
  frameworks: string[];
  databases: string[];
  infrastructure: string[];
  components: Array<{
    name: string;
    type: string;
    technology: string;
    path: string;
  }>;
  relationships: Array<{
    from: string;
    to: string;
    type: string;
  }>;
  manifests: Array<{
    file: string;
    type: string;
    language: string;
  }>;
  scannedAt: string;
}
