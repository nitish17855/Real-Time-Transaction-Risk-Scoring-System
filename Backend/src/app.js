import express from 'express';
import authRoutes from './routes/authRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import stressTestRoutes from './routes/stressTestRoutes.js';
import configRoutes from './routes/configRoutes.js';
import { requestIdMiddleware } from './middleware/requestIdMiddleware.js';
import { metricsMiddleware } from './middleware/metricsMiddleware.js';
import { auditLoggerMiddleware } from './middleware/auditMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthController } from './controllers/HealthController.js';

const app = express();

// CORS Middleware for Frontend Console Communication
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-request-id');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 1. Request Correlation ID Middleware
app.use(requestIdMiddleware);

// 2. Performance Metrics Observability Middleware
app.use(metricsMiddleware);

// 3. Global Security Audit Logger Middleware
app.use(auditLoggerMiddleware);

// 4. Health & Readiness Observability Endpoints
app.get('/health', (req, res) => healthController.getHealth(req, res));
app.get('/ready', (req, res) => healthController.getReadiness(req, res));

// 5. API Routes (Mounted on /api and /api/v1 for route alias flexibility)
app.use('/api/v1', authRoutes);
app.use('/api/v1', accountRoutes);
app.use('/api/v1', transactionRoutes);
app.use('/api/v1', stressTestRoutes);
app.use('/api/v1', configRoutes);
app.use('/api', accountRoutes);
app.use('/api', transactionRoutes);
app.use('/api', stressTestRoutes);
app.use('/api', configRoutes);


// 6. Centralized RFC 7807 Error Pipeline Middleware
app.use(errorHandler);

export default app;
