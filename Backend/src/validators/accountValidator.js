import { z } from 'zod';

export const transactionQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  type: z.enum(['CASH_IN', 'CASH_OUT', 'PAYMENT', 'TRANSFER', 'DEBIT']).optional(),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED_FRAUD', 'FAILED_VALIDATION', 'FAILED_SYSTEM', 'ROLLED_BACK']).optional(),
  startDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  endDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  sortBy: z.enum(['createdAt', 'amount']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const transactionRefParamSchema = z.object({
  reference: z.string().min(1, 'Transaction reference is required'),
});
