import { accountService } from '../services/AccountService.js';
import { transactionQuerySchema, transactionRefParamSchema } from '../validators/accountValidator.js';

export class AccountController {
  async getAccountSummary(req, res, next) {
    try {
      const userId = req.user.id;
      const data = await accountService.getAccountSummary(userId);

      return res.status(200).json({
        success: true,
        message: 'Account summary retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAccountBalance(req, res, next) {
    try {
      const userId = req.user.id;
      const data = await accountService.getAccountBalance(userId);

      return res.status(200).json({
        success: true,
        message: 'Account balance retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTransactionHistory(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedFilters = transactionQuerySchema.parse(req.query);
      const data = await accountService.getTransactionHistory(userId, validatedFilters);

      return res.status(200).json({
        success: true,
        message: 'Transaction history retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTransactionByReference(req, res, next) {
    try {
      const userId = req.user.id;
      const { reference } = transactionRefParamSchema.parse(req.params);
      const data = await accountService.getTransactionByReference(userId, reference);

      return res.status(200).json({
        success: true,
        message: 'Transaction details retrieved successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async freezeAccount(req, res, next) {
    try {
      const userId = req.user.id;
      const data = await accountService.freezeAccount(userId);

      return res.status(200).json({
        success: true,
        message: 'Account frozen successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  async unfreezeAccount(req, res, next) {
    try {
      const userId = req.user.id;
      const data = await accountService.unfreezeAccount(userId);

      return res.status(200).json({
        success: true,
        message: 'Account unfrozen successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const accountController = new AccountController();
