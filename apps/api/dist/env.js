"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Carga apps/api/.env en process.env sin dependencias externas.
 * No sobrescribe variables que ya existan en el entorno.
 */
const envPath = path_1.default.resolve(__dirname, '..', '.env');
if (fs_1.default.existsSync(envPath)) {
    for (const raw of fs_1.default.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#'))
            continue;
        const eq = line.indexOf('=');
        if (eq === -1)
            continue;
        const key = line.slice(0, eq).trim();
        const value = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
        if (key && process.env[key] === undefined) {
            process.env[key] = value;
        }
    }
}
//# sourceMappingURL=env.js.map