import { transactionService } from '../services/TransactionService.js';
import {
  transferPayloadSchema,
  paymentPayloadSchema,
  cashOperationPayloadSchema,
  debitPayloadSchema,
} from '../validators/transactionOperationsValidator.js';

export class TransactionController {
  async transfer(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = transferPayloadSchema.parse(req.body);

      const result = await transactionService.executeTransaction({
        userId,
        type: 'TRANSFER',
        amount: validatedData.amount,
        receiverAccountNumber: validatedData.receiverAccountNumber,
      });

      const statusCode = result.manualReview ? 202 : 200;

      return res.status(statusCode).json({
        success: true,
        message: result.manualReview
          ? 'Transfer accepted and flagged for compliance review'
          : 'Transfer executed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async payment(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = paymentPayloadSchema.parse(req.body);

      const result = await transactionService.executeTransaction({
        userId,
        type: 'PAYMENT',
        amount: validatedData.amount,
      });

      const statusCode = result.manualReview ? 202 : 200;

      return res.status(statusCode).json({
        success: true,
        message: result.manualReview
          ? 'Payment accepted and flagged for compliance review'
          : 'Payment processed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async cashIn(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = cashOperationPayloadSchema.parse(req.body);

      const result = await transactionService.executeTransaction({
        userId,
        type: 'CASH_IN',
        amount: validatedData.amount,
      });

      const statusCode = result.manualReview ? 202 : 200;

      return res.status(statusCode).json({
        success: true,
        message: 'Cash deposit processed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async cashOut(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = cashOperationPayloadSchema.parse(req.body);

      const result = await transactionService.executeTransaction({
        userId,
        type: 'CASH_OUT',
        amount: validatedData.amount,
      });

      const statusCode = result.manualReview ? 202 : 200;

      return res.status(statusCode).json({
        success: true,
        message: result.manualReview
          ? 'Cash withdrawal accepted and flagged for compliance review'
          : 'Cash withdrawal processed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async debit(req, res, next) {
    try {
      const userId = req.user.id;
      const validatedData = debitPayloadSchema.parse(req.body);

      const result = await transactionService.executeTransaction({
        userId,
        type: 'DEBIT',
        amount: validatedData.amount,
      });

      const statusCode = result.manualReview ? 202 : 200;

      return res.status(statusCode).json({
        success: true,
        message: result.manualReview
          ? 'Direct debit accepted and flagged for compliance review'
          : 'Direct debit processed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const transactionController = new TransactionController();
