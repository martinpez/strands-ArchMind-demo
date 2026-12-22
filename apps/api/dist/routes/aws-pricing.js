"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const pricing_engine_1 = require("../pricing-engine");
const router = express_1.default.Router();
router.post('/compare', (req, res) => {
    const { projectPath, vCPU = 1, memoryGB = 1, monthlyHours = 730, monthlyRequests = 100000, replicas = 1, databaseEngine = 'none', storageGB = 20, dbMonthlyHours = 730, region = 'us-east-1', } = req.body;
    if (!projectPath || typeof projectPath !== 'string') {
        return res.status(400).json({ error: 'projectPath es requerido' });
    }
    const inputs = {
        region,
        vCPU,
        memoryGB,
        monthlyHours,
        monthlyRequests,
        replicas,
        databaseEngine: databaseEngine,
        storageGB,
        dbMonthlyHours,
    };
    try {
        const result = (0, pricing_engine_1.compareDeploymentOptions)(inputs);
        res.json(result);
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Error calculando costos AWS' });
    }
});
exports.default = router;
//# sourceMappingURL=aws-pricing.js.map