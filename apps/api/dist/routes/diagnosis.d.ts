import { DiagnosisResult } from '../agents/supervisor-agent';
declare const router: import("express-serve-static-core").Router;
interface ScanMetadata {
    name?: string;
    languages?: string[];
    frameworks?: string[];
    databases?: string[];
    infrastructure?: string[];
}
export declare function fetchScanMetadata(projectPath: string): Promise<ScanMetadata | null>;
export declare function saveToHistory(projectPath: string, metadata: ScanMetadata | null, result: DiagnosisResult): number | undefined;
export default router;
