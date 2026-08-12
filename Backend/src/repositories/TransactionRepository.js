import { eq, or, and, gte, lte, desc, asc, sql } from 'drizzle-orm';
import db from '../config/db.js';
import { transactions } from '../db/schema.js';

export class TransactionRepository {
  async createPendingTransaction(data, tx = db) {
    const [txn] = await tx
      .insert(transactions)
      .values({
        reference: data.reference,
        senderAccountId: data.senderAccountId || null,
        receiverAccountId: data.receiverAccountId || null,
        amount: String(data.amount),
        type: data.type,
        status: 'PENDING',
      })
      .returning();
    return txn;
  }

  async updateTransactionStatus(id, data, tx = db) {
    const [updated] = await tx
      .update(transactions)
      .set({
        status: data.status,
        oldBalanceOrig: data.oldBalanceOrig !== undefined ? String(data.oldBalanceOrig) : null,
        newBalanceOrig: data.newBalanceOrig !== undefined ? String(data.newBalanceOrig) : null,
        oldBalanceDest: data.oldBalanceDest !== undefined ? String(data.oldBalanceDest) : null,
        newBalanceDest: data.newBalanceDest !== undefined ? String(data.newBalanceDest) : null,
      })
      .where(eq(transactions.id, id))
      .returning();
    return updated;
  }

  async findByReference(reference, tx = db) {
    const results = await tx
      .select({
        id: transactions.id,
        reference: transactions.reference,
        type: transactions.type,
        amount: transactions.amount,
        status: transactions.status,
        senderAccountId: transactions.senderAccountId,
        receiverAccountId: transactions.receiverAccountId,
        oldBalanceOrig: transactions.oldBalanceOrig,
        newBalanceOrig: transactions.newBalanceOrig,
        oldBalanceDest: transactions.oldBalanceDest,
        newBalanceDest: transactions.newBalanceDest,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .where(eq(transactions.reference, reference));

    return results[0] || null;
  }

  async findAccountTransactions(accountId, { page = 1, limit = 10, type, status, startDate, endDate, sortBy = 'createdAt', order = 'desc' }, tx = db) {
    const offset = (page - 1) * limit;

    const conditions = [
      or(eq(transactions.senderAccountId, accountId), eq(transactions.receiverAccountId, accountId)),
    ];

    if (type) {
      conditions.push(eq(transactions.type, type));
    }

    if (status) {
      conditions.push(eq(transactions.status, status));
    }

    if (startDate) {
      conditions.push(gte(transactions.createdAt, new Date(startDate)));
    }

    if (endDate) {
      conditions.push(lte(transactions.createdAt, new Date(endDate)));
    }

    const whereClause = and(...conditions);
    const orderDirection = order === 'asc' ? asc(transactions[sortBy] || transactions.createdAt) : desc(transactions[sortBy] || transactions.createdAt);

    const [items, totalResult] = await Promise.all([
      tx
        .select()
        .from(transactions)
        .where(whereClause)
        .orderBy(orderDirection)
        .limit(limit)
        .offset(offset),
      tx
        .select({ count: sql`count(*)` })
        .from(transactions)
        .where(whereClause),
    ]);

    const total = Number(totalResult[0]?.count || 0);

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}

export const transactionRepository = new TransactionRepository();
