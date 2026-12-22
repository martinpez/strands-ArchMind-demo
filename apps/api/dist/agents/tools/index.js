"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tools = void 0;
exports.registerTool = registerTool;
exports.getToolByName = getToolByName;
exports.listTools = listTools;
const scan_project_1 = require("./scan-project");
const analyze_dependencies_1 = require("./analyze-dependencies");
const detect_circular_dependencies_1 = require("./detect-circular-dependencies");
const analyze_module_structure_1 = require("./analyze-module-structure");
const identify_architecture_patterns_1 = require("./identify-architecture-patterns");
const calculate_code_metrics_1 = require("./calculate-code-metrics");
const fetch_url_1 = require("./fetch-url");
exports.tools = [
    scan_project_1.scanProjectTool,
    analyze_dependencies_1.analyzeDependenciesTool,
    detect_circular_dependencies_1.detectCircularDependenciesTool,
    analyze_module_structure_1.analyzeModuleStructureTool,
    identify_architecture_patterns_1.identifyArchitecturePatternsTool,
    calculate_code_metrics_1.calculateCodeMetricsTool,
    fetch_url_1.fetchUrlTool,
];
function registerTool(tool) {
    exports.tools.push(tool);
}
function getToolByName(name) {
    return exports.tools.find(t => t.name === name);
}
function listTools() {
    return [...exports.tools];
}
//# sourceMappingURL=index.js.map