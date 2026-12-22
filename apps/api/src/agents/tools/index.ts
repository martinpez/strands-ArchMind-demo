import { Tool } from './types';
import { scanProjectTool } from './scan-project';
import { analyzeDependenciesTool } from './analyze-dependencies';
import { detectCircularDependenciesTool } from './detect-circular-dependencies';
import { analyzeModuleStructureTool } from './analyze-module-structure';
import { identifyArchitecturePatternsTool } from './identify-architecture-patterns';
import { calculateCodeMetricsTool } from './calculate-code-metrics';
import { fetchUrlTool } from './fetch-url';

export { Tool } from './types';

export const tools: Tool[] = [
  scanProjectTool,
  analyzeDependenciesTool,
  detectCircularDependenciesTool,
  analyzeModuleStructureTool,
  identifyArchitecturePatternsTool,
  calculateCodeMetricsTool,
  fetchUrlTool,
];

export function registerTool(tool: Tool): void {
  tools.push(tool);
}

export function getToolByName(name: string): Tool | undefined {
  return tools.find(t => t.name === name);
}

export function listTools(): Tool[] {
  return [...tools];
}