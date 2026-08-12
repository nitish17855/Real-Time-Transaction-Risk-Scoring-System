import { Router } from 'express';
import { authController } from '../controllers/AuthController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

// Public routes
router.post('/auth/register', (req, res, next) => authController.register(req, res, next));
router.post('/auth/login', (req, res, next) => authController.login(req, res, next));

// Protected routes
router.get('/user/profile', authenticateToken, (req, res, next) => authController.getProfile(req, res, next));
router.put('/user/profile', authenticateToken, (req, res, next) => authController.updateProfile(req, res, next));

export default router;
