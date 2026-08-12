import { Router } from 'express';
import { stressTestController } from '../controllers/StressTestController.js';

const router = Router();

// Public Stress Test Endpoints (bypassing auth middleware for guest resume visitors)
router.post('/stress-test/start', (req, res, next) => stressTestController.start(req, res, next));
router.post('/stress-test/stop', (req, res, next) => stressTestController.stop(req, res, next));
router.get('/stress-test/status', (req, res, next) => stressTestController.status(req, res, next));
router.post('/stress-test/evaluate', (req, res, next) => stressTestController.evaluate(req, res, next));

export default router;
