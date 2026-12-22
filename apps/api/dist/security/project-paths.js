"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.allowedRoots = allowedRoots;
exports.checkProjectPath = checkProjectPath;
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
function allowedRoots() {
    const configured = process.env.ARCHMIND_ALLOWED_ROOTS?.split(path_1.default.delimiter).map((p) => p.trim()).filter(Boolean);
    const roots = configured && configured.length > 0 ? configured : [os_1.default.homedir()];
    return roots.map((root) => realOrResolved(root));
}
function realOrResolved(p) {
    try {
        return fs_1.default.realpathSync(p);
    }
    catch {
        return path_1.default.resolve(p);
    }
}
function isInside(child, parent) {
    const rel = path_1.default.relative(parent, child);
    return rel === '' || (!rel.startsWith('..') && !path_1.default.isAbsolute(rel));
}
/** Devuelve null si la ruta es un directorio autorizado; si no, el error HTTP a devolver. */
function checkProjectPath(projectPath) {
    if (!projectPath || typeof projectPath !== 'string') {
        return { status: 400, error: 'projectPath es requerido' };
    }
    let real;
    try {
        real = fs_1.default.realpathSync(projectPath);
    }
    catch {
        return { status: 404, error: 'La ruta del proyecto no existe' };
    }
    if (!fs_1.default.statSync(real).isDirectory()) {
        return { status: 400, error: 'projectPath debe ser un directorio' };
    }
    if (!allowedRoots().some((root) => isInside(real, root))) {
        return {
            status: 403,
            error: 'La ruta está fuera de los directorios autorizados. Configura ARCHMIND_ALLOWED_ROOTS si es necesario.',
        };
    }
    return null;
}
//# sourceMappingURL=project-paths.js.map