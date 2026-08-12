import { accountRepository } from '../repositories/AccountRepository.js';
import { transactionRepository } from '../repositories/TransactionRepository.js';

export class AccountService {
  // Utility helper to ensure account exists for user or provisions default account
  async getOrCreateAccount(userId) {
    let account = await accountRepository.findByUserId(userId);
    if (!account) {
      // Provision default account (e.g. 10-digit random number)
      const accountNumber = '10' + Math.floor(10000000 + Math.random() * 90000000).toString();
      account = await accountRepository.createAccount({
        userId,
        accountNumber,
        initialBalance: '1000.00',
      });
    }
    return account;
  }

  async getAccountSummary(userId) {
    const account = await this.getOrCreateAccount(userId);
    return {
      accountNumber: account.accountNumber,
      availableBalance: account.currentBalance,
      status: account.status,
      createdDate: account.createdAt,
    };
  }

  async getAccountBalance(userId) {
    const account = await this.getOrCreateAccount(userId);
    return {
      availableBalance: account.currentBalance,
    };
  }

  async getTransactionHistory(userId, filters) {
    const account = await this.getOrCreateAccount(userId);
    return transactionRepository.findAccountTransactions(account.id, filters);
  }

  async getTransactionByReference(userId, reference) {
    const account = await this.getOrCreateAccount(userId);
    const transaction = await transactionRepository.findByReference(reference);

    if (!transaction) {
      const error = new Error('Transaction not found');
      error.statusCode = 404;
      error.code = 'TRANSACTION_NOT_FOUND';
      throw error;
    }

    // Ownership Verification Check
    const isSender = transaction.senderAccountId === account.id;
    const isReceiver = transaction.receiverAccountId === account.id;

    if (!isSender && !isReceiver) {
      const error = new Error('Unauthorized. You do not have permission to view this transaction.');
      error.statusCode = 403;
      error.code = 'FORBIDDEN_TRANSACTION_ACCESS';
      throw error;
    }

    return transaction;
  }

  async freezeAccount(userId) {
    const account = await this.getOrCreateAccount(userId);

    if (account.status === 'SUSPENDED') {
      const error = new Error('Account is already frozen');
      error.statusCode = 400;
      error.code = 'ACCOUNT_ALREADY_SUSPENDED';
      throw error;
    }

    const updatedAccount = await accountRepository.updateStatus(
      account.id,
      'SUSPENDED',
      account.version
    );

    if (!updatedAccount) {
      const error = new Error('Concurrency lock error while updating account status. Please retry.');
      error.statusCode = 409;
      error.code = 'OPTIMISTIC_LOCK_FAILURE';
      throw error;
    }

    return {
      accountNumber: updatedAccount.accountNumber,
      status: updatedAccount.status,
      updatedAt: updatedAccount.updatedAt,
    };
  }

  async unfreezeAccount(userId) {
    const account = await this.getOrCreateAccount(userId);

    if (account.status === 'ACTIVE') {
      const error = new Error('Account is already active');
      error.statusCode = 400;
      error.code = 'ACCOUNT_ALREADY_ACTIVE';
      throw error;
    }

    const updatedAccount = await accountRepository.updateStatus(
      account.id,
      'ACTIVE',
      account.version
    );

    if (!updatedAccount) {
      const error = new Error('Concurrency lock error while updating account status. Please retry.');
      error.statusCode = 409;
      error.code = 'OPTIMISTIC_LOCK_FAILURE';
      throw error;
    }

    return {
      accountNumber: updatedAccount.accountNumber,
      status: updatedAccount.status,
      updatedAt: updatedAccount.updatedAt,
    };
  }
}

export const accountService = new AccountService();
