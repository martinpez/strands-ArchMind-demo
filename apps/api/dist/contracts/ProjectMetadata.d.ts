export interface ProjectMetadata {
    name: string;
    path: string;
    languages: string[];
    languageSource?: 'manifest' | 'file_extension';
    frameworks: string[];
    databases: string[];
    infrastructure: string[];
    components: Component[];
    relationships: Relationship[];
    manifests: Manifest[];
    scannedAt: string;
}
export interface Component {
    name: string;
    type: 'frontend' | 'api' | 'worker' | 'database' | 'ui' | 'other';
    technology: string;
    path: string;
}
export interface Relationship {
    from: string;
    to: string;
    type: string;
}
export interface Manifest {
    file: string;
    type: string;
    language: string;
}
