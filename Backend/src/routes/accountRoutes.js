import { Router } from 'express';
import { accountController } from '../controllers/AccountController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

// Account endpoints (JWT Authenticated)
router.get('/accounts/me', authenticateToken, (req, res, next) => accountController.getAccountSummary(req, res, next));
router.get('/accounts/me/balance', authenticateToken, (req, res, next) => accountController.getAccountBalance(req, res, next));
router.get('/accounts/me/transactions', authenticateToken, (req, res, next) => accountController.getTransactionHistory(req, res, next));
router.patch('/accounts/me/freeze', authenticateToken, (req, res, next) => accountController.freezeAccount(req, res, next));
router.patch('/accounts/me/unfreeze', authenticateToken, (req, res, next) => accountController.unfreezeAccount(req, res, next));

// Transaction endpoints (JWT Authenticated & Ownership verified)
router.get('/transactions/:reference', authenticateToken, (req, res, next) => accountController.getTransactionByReference(req, res, next));

export default router;
