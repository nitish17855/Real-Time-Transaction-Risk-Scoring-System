import { eq, sql } from 'drizzle-orm';
import db from '../config/db.js';
import { accounts } from '../db/schema.js';

export class AccountRepository {
  async findByUserId(userId, tx = db) {
    const results = await tx.select().from(accounts).where(eq(accounts.userId, userId));
    return results[0] || null;
  }

  async findById(accountId, tx = db) {
    const results = await tx.select().from(accounts).where(eq(accounts.id, accountId));
    return results[0] || null;
  }

  async findByAccountNumber(accountNumber, tx = db) {
    const results = await tx.select().from(accounts).where(eq(accounts.accountNumber, accountNumber));
    return results[0] || null;
  }

  // Pessimistic Row Lock (FOR UPDATE) by User ID
  async findByUserIdWithLock(userId, tx) {
    const results = await tx
      .select()
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .for('update');
    return results[0] || null;
  }

  // Pessimistic Row Lock (FOR UPDATE) by Account ID
  async findByIdWithLock(accountId, tx) {
    const results = await tx
      .select()
      .from(accounts)
      .where(eq(accounts.id, accountId))
      .for('update');
    return results[0] || null;
  }

  async createAccount({ userId, accountNumber, initialBalance = '1000.00' }, tx = db) {
    const [account] = await tx
      .insert(accounts)
      .values({
        userId,
        accountNumber,
        currentBalance: initialBalance,
        status: 'ACTIVE',
        version: 1,
      })
      .returning();
    return account;
  }

  // Optimistic Locking Update (where version = expectedVersion)
  async updateStatus(accountId, status, expectedVersion, tx = db) {
    const [updated] = await tx
      .update(accounts)
      .set({
        status,
        version: sql`${accounts.version} + 1`,
        updatedAt: new Date(),
      })
      .where(sql`${accounts.id} = ${accountId} AND ${accounts.version} = ${expectedVersion}`)
      .returning();

    return updated || null;
  }

  async updateBalance(accountId, newBalance, expectedVersion, tx = db) {
    const [updated] = await tx
      .update(accounts)
      .set({
        currentBalance: String(newBalance),
        version: sql`${accounts.version} + 1`,
        updatedAt: new Date(),
      })
      .where(sql`${accounts.id} = ${accountId} AND ${accounts.version} = ${expectedVersion}`)
      .returning();

    return updated || null;
  }
}

export const accountRepository = new AccountRepository();
