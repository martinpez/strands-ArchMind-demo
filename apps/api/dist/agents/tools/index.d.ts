import { Tool } from './types';
export { Tool } from './types';
export declare const tools: Tool[];
export declare function registerTool(tool: Tool): void;
export declare function getToolByName(name: string): Tool | undefined;
export declare function listTools(): Tool[];
