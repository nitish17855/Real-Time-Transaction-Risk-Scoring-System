import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  timestamp,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const accountStatusEnum = pgEnum('account_status', ['ACTIVE', 'SUSPENDED', 'CLOSED']);
export const transactionTypeEnum = pgEnum('transaction_type', [
  'CASH_IN',
  'CASH_OUT',
  'PAYMENT',
  'TRANSFER',
  'DEBIT',
]);
export const transactionStatusEnum = pgEnum('transaction_status', [
  'PENDING',
  'SUCCESS',
  'FAILED_FRAUD',
  'FAILED_VALIDATION',
  'FAILED_SYSTEM',
  'ROLLED_BACK',
]);
export const riskDecisionEnum = pgEnum('risk_decision', ['APPROVE', 'REVIEW', 'REJECT']);
export const alertSeverityEnum = pgEnum('alert_severity', ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export const alertStatusEnum = pgEnum('alert_status', [
  'OPEN',
  'INVESTIGATING',
  'RESOLVED',
  'FALSE_POSITIVE',
]);

// 1. Users Table
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Accounts Table
export const accounts = pgTable('accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  accountNumber: varchar('account_number', { length: 20 }).notNull().unique(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  currentBalance: numeric('current_balance', { precision: 15, scale: 2 })
    .notNull()
    .default('0.00'),
  status: accountStatusEnum('status').default('ACTIVE').notNull(),
  version: integer('version').default(1).notNull(), // Optimistic Locking
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Transactions Table
export const transactions = pgTable('transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  reference: varchar('reference', { length: 50 }).notNull().unique(),
  senderAccountId: uuid('sender_account_id').references(() => accounts.id),
  receiverAccountId: uuid('receiver_account_id').references(() => accounts.id),
  amount: numeric('amount', { precision: 15, scale: 2 }).notNull(),
  type: transactionTypeEnum('type').notNull(),
  status: transactionStatusEnum('status').default('PENDING').notNull(),
  oldBalanceOrig: numeric('old_balance_orig', { precision: 15, scale: 2 }),
  newBalanceOrig: numeric('new_balance_orig', { precision: 15, scale: 2 }),
  oldBalanceDest: numeric('old_balance_dest', { precision: 15, scale: 2 }),
  newBalanceDest: numeric('new_balance_dest', { precision: 15, scale: 2 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. Prediction Logs Table
export const predictionLogs = pgTable('prediction_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  transactionId: uuid('transaction_id')
    .notNull()
    .unique()
    .references(() => transactions.id, { onDelete: 'cascade' }),
  step: integer('step').notNull(),
  type: varchar('type', { length: 30 }).notNull(),
  amount: numeric('amount', { precision: 15, scale: 2 }).notNull(),
  oldbalanceOrg: numeric('oldbalance_org', { precision: 15, scale: 2 }).notNull(),
  newbalanceOrig: numeric('newbalance_orig', { precision: 15, scale: 2 }).notNull(),
  oldbalanceDest: numeric('oldbalance_dest', { precision: 15, scale: 2 }).notNull(),
  newbalanceDest: numeric('newbalance_dest', { precision: 15, scale: 2 }).notNull(),
  prediction: integer('prediction').notNull(), // 0: legit, 1: fraud
  fraudProbability: numeric('fraud_probability', { precision: 5, scale: 4 }).notNull(),
  decision: riskDecisionEnum('decision').notNull(), // APPROVE, REVIEW, REJECT
  predictionLatencyMs: integer('prediction_latency_ms').notNull(),
  transactionLatencyMs: integer('transaction_latency_ms'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. Fraud Alerts Table
export const fraudAlerts = pgTable('fraud_alerts', {
  id: uuid('id').defaultRandom().primaryKey(),
  predictionLogId: uuid('prediction_log_id').references(() => predictionLogs.id),
  accountId: uuid('account_id').references(() => accounts.id),
  severity: alertSeverityEnum('severity').notNull(),
  reason: text('reason').notNull(),
  status: alertStatusEnum('status').default('OPEN').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Audit Logs Table
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id),
  ipAddress: varchar('ip_address', { length: 45 }),
  endpoint: varchar('endpoint', { length: 255 }).notNull(),
  requestBody: text('request_body'),
  responseBody: text('response_body'),
  statusCode: integer('status_code').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  auditLogs: many(auditLogs),
}));

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
  sentTransactions: many(transactions, { relationName: 'sender' }),
  receivedTransactions: many(transactions, { relationName: 'receiver' }),
  fraudAlerts: many(fraudAlerts),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  senderAccount: one(accounts, {
    fields: [transactions.senderAccountId],
    references: [accounts.id],
    relationName: 'sender',
  }),
  receiverAccount: one(accounts, {
    fields: [transactions.receiverAccountId],
    references: [accounts.id],
    relationName: 'receiver',
  }),
  predictionLog: one(predictionLogs, {
    fields: [transactions.id],
    references: [predictionLogs.transactionId],
  }),
}));

export const predictionLogsRelations = relations(predictionLogs, ({ one, many }) => ({
  transaction: one(transactions, {
    fields: [predictionLogs.transactionId],
    references: [transactions.id],
  }),
  fraudAlerts: many(fraudAlerts),
}));

export const fraudAlertsRelations = relations(fraudAlerts, ({ one }) => ({
  predictionLog: one(predictionLogs, {
    fields: [fraudAlerts.predictionLogId],
    references: [predictionLogs.id],
  }),
  account: one(accounts, {
    fields: [fraudAlerts.accountId],
    references: [accounts.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));