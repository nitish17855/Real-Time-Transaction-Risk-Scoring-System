import { Router } from 'express';
import { configController } from '../controllers/ConfigController.js';

const router = Router();

// Configuration & Observability Endpoints
router.get('/config/pipeline', (req, res) => configController.getPipelineConfig(req, res));
router.post('/config/pipeline', (req, res, next) => configController.setPipelineConfig(req, res, next));
router.get('/kafka/metrics', (req, res) => configController.getKafkaMetrics(req, res));
router.get('/kafka/stream', (req, res) => configController.streamKafkaEvents(req, res));

export default router;
