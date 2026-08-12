import path from 'path';
import { pool } from '../config/db.js';
import { pythonMLBridge } from '../services/PythonMLBridge.js';
import { validateModelMetadata } from '../utils/modelValidator.js';
import { env } from '../config/env.js';

export class HealthController {
  async getHealth(req, res) {
    const requestId = req.requestId || req.id;
    const uptimeSeconds = process.uptime();

    let dbStatus = 'DOWN';
    try {
      await pool.query('SELECT 1');
      dbStatus = 'UP';
    } catch (e) {
      dbStatus = 'DOWN';
    }

    const pythonHealthy = pythonMLBridge.isHealthy();

    return res.status(200).json({
      success: true,
      requestId,
      message: 'System health status',
      data: {
        status: dbStatus === 'UP' && pythonHealthy ? 'UP' : 'DEGRADED',
        timestamp: new Date().toISOString(),
        systemUptimeSeconds: Math.floor(uptimeSeconds),
        components: {
          api: 'UP',
          database: dbStatus,
          pythonML: pythonHealthy ? 'UP' : 'DOWN',
        },
        model: {
          version: '1.0.0',
          featureEngineeringVersion: 'v1',
        },
      },
    });
  }

  async getReadiness(req, res) {
    const requestId = req.requestId || req.id;
    const checks = {
      database: false,
      pythonML: false,
      modelMetadata: false,
    };

    // 1. DB Readiness Probe
    try {
      await pool.query('SELECT 1');
      checks.database = true;
    } catch (err) {
      checks.database = false;
    }

    // 2. Python ML Worker Readiness Probe
    checks.pythonML = pythonMLBridge.isHealthy();

    // 3. Metadata Compatibility Probe
    try {
      const metadataPath = path.resolve(process.cwd(), '../Ml/model_metadata.json');
      validateModelMetadata(metadataPath);
      checks.modelMetadata = true;
    } catch (err) {
      checks.modelMetadata = false;
    }

    const isReady = checks.database && checks.pythonML && checks.modelMetadata;
    const statusCode = isReady ? 200 : 503;

    return res.status(statusCode).json({
      success: isReady,
      requestId,
      message: isReady ? 'Service is ready to handle traffic' : 'Service is not ready',
      data: {
        ready: isReady,
        checks,
        timestamp: new Date().toISOString(),
      },
    });
  }
}

export const healthController = new HealthController();
