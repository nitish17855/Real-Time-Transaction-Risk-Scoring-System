import { accountRepository } from '../repositories/AccountRepository.js';

export class TransactionValidator {
  /**
   * Validates banking rules for a requested operation.
   * Communicates with repositories to fetch sender/receiver accounts.
   *
   * @param {Object} params
   * @param {string} params.userId - Authenticated user ID requesting the transaction
   * @param {string} params.type - Transaction type ('CASH_IN', 'CASH_OUT', 'PAYMENT', 'TRANSFER', 'DEBIT')
   * @param {number} params.amount - Numeric transaction amount
   * @param {string} [params.senderAccountId] - Sender account ID
   * @param {string} [params.senderAccountNumber] - Sender account number
   * @param {string} [params.receiverAccountId] - Receiver account ID
   * @param {string} [params.receiverAccountNumber] - Receiver account number
   * @param {Object} [tx] - Drizzle transaction handle for row-locking
   */
  static async validateTransaction(params, tx) {
    const {
      userId,
      type,
      amount,
      senderAccountId,
      senderAccountNumber,
      receiverAccountId,
      receiverAccountNumber,
    } = params;

    const numericAmount = Number(amount);

    // 1. Valid Transaction Type Check
    const validTypes = ['CASH_IN', 'CASH_OUT', 'PAYMENT', 'TRANSFER', 'DEBIT'];
    if (!validTypes.includes(type)) {
      const error = new Error(`Invalid transaction type: '${type}'. Allowed: ${validTypes.join(', ')}`);
      error.statusCode = 400;
      error.code = 'INVALID_TRANSACTION_TYPE';
      throw error;
    }

    // 2. Amount > 0 Check
    if (isNaN(numericAmount) || numericAmount <= 0) {
      const error = new Error('Transaction amount must be a positive number greater than 0');
      error.statusCode = 400;
      error.code = 'INVALID_TRANSACTION_AMOUNT';
      throw error;
    }

    let senderAccount = null;
    let receiverAccount = null;

    // Fetch Sender Account if provided
    if (senderAccountId) {
      senderAccount = await accountRepository.findById(senderAccountId, tx);
    } else if (senderAccountNumber) {
      senderAccount = await accountRepository.findByAccountNumber(senderAccountNumber, tx);
    } else if (userId) {
      senderAccount = await accountRepository.findByUserId(userId, tx);
    }

    // Fetch Receiver Account if provided
    if (receiverAccountId) {
      receiverAccount = await accountRepository.findById(receiverAccountId, tx);
    } else if (receiverAccountNumber) {
      receiverAccount = await accountRepository.findByAccountNumber(receiverAccountNumber, tx);
    }

    // 3. Sender Requirement Check (TRANSFER, CASH_OUT, PAYMENT, DEBIT require sender)
    if (type !== 'CASH_IN' && !senderAccount) {
      const error = new Error('Sender account is required and does not exist');
      error.statusCode = 404;
      error.code = 'SENDER_ACCOUNT_NOT_FOUND';
      throw error;
    }

    // 4. Ownership Validation Check (User must own sender account for outbound operations)
    if (senderAccount && userId && senderAccount.userId !== userId) {
      const error = new Error('Unauthorized. You do not own the specified sender account');
      error.statusCode = 403;
      error.code = 'FORBIDDEN_ACCOUNT_OWNERSHIP';
      throw error;
    }

    // 5. Account Active Check (Not SUSPENDED or CLOSED)
    if (senderAccount && senderAccount.status !== 'ACTIVE') {
      const error = new Error(`Sender account is ${senderAccount.status}. Banking operations are disabled.`);
      error.statusCode = 403;
      error.code = `SENDER_ACCOUNT_${senderAccount.status}`;
      throw error;
    }

    // 6. Receiver Requirement Check for TRANSFER
    if (type === 'TRANSFER') {
      if (!receiverAccount) {
        const error = new Error('Receiver account is required for TRANSFER operations');
        error.statusCode = 404;
        error.code = 'RECEIVER_ACCOUNT_NOT_FOUND';
        throw error;
      }

      if (receiverAccount.status !== 'ACTIVE') {
        const error = new Error(`Receiver account is ${receiverAccount.status}. Cannot receive transfers.`);
        error.statusCode = 400;
        error.code = `RECEIVER_ACCOUNT_${receiverAccount.status}`;
        throw error;
      }

      // Sender != Receiver check
      if (senderAccount && senderAccount.id === receiverAccount.id) {
        const error = new Error('Sender and Receiver accounts cannot be the same');
        error.statusCode = 400;
        error.code = 'SELF_TRANSFER_NOT_ALLOWED';
        throw error;
      }
    }

    // 7. Sufficient Balance Check (for CASH_OUT, PAYMENT, TRANSFER, DEBIT)
    if (type !== 'CASH_IN' && senderAccount) {
      const currentBalance = Number(senderAccount.currentBalance);
      if (currentBalance < numericAmount) {
        const error = new Error(`Insufficient account balance. Available: ${currentBalance.toFixed(2)}, Requested: ${numericAmount.toFixed(2)}`);
        error.statusCode = 400;
        error.code = 'INSUFFICIENT_FUNDS';
        throw error;
      }
    }

    return {
      senderAccount,
      receiverAccount,
      type,
      amount: numericAmount,
    };
  }
}
