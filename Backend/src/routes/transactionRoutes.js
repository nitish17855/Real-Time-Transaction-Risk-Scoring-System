import { Router } from 'express';
import { transactionController } from '../controllers/TransactionController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

// Banking Operations Endpoints (JWT Authenticated & Audit Logged)
router.post('/transactions/transfer', authenticateToken, (req, res, next) => transactionController.transfer(req, res, next));
router.post('/transactions/payment', authenticateToken, (req, res, next) => transactionController.payment(req, res, next));
router.post('/transactions/cash-in', authenticateToken, (req, res, next) => transactionController.cashIn(req, res, next));
router.post('/transactions/cash-out', authenticateToken, (req, res, next) => transactionController.cashOut(req, res, next));
router.post('/transactions/debit', authenticateToken, (req, res, next) => transactionController.debit(req, res, next));

export default router;
