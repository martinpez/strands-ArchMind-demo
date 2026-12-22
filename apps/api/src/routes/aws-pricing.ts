import express from 'express';
import { compareDeploymentOptions, type PricingInputs } from '../pricing-engine';

const router = express.Router();

router.post('/compare', (req, res) => {
  const {
    projectPath,
    vCPU = 1,
    memoryGB = 1,
    monthlyHours = 730,
    monthlyRequests = 100000,
    replicas = 1,
    databaseEngine = 'none',
    storageGB = 20,
    dbMonthlyHours = 730,
    region = 'us-east-1',
  } = req.body;

  if (!projectPath || typeof projectPath !== 'string') {
    return res.status(400).json({ error: 'projectPath es requerido' });
  }

  const inputs: PricingInputs = {
    region,
    vCPU,
    memoryGB,
    monthlyHours,
    monthlyRequests,
    replicas,
    databaseEngine: databaseEngine as any,
    storageGB,
    dbMonthlyHours,
  };

  try {
    const result = compareDeploymentOptions(inputs);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Error calculando costos AWS' });
  }
});

export default router;