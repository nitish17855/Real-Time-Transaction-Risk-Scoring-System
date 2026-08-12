import { z } from 'zod';

export const transferPayloadSchema = z.object({
  receiverAccountNumber: z.string().min(1, 'Receiver account number is required'),
  amount: z.coerce.number().positive('Transfer amount must be greater than 0'),
});

export const paymentPayloadSchema = z.object({
  merchantId: z.string().optional(),
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
});

export const cashOperationPayloadSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
});

export const debitPayloadSchema = z.object({
  amount: z.coerce.number().positive('Debit amount must be greater than 0'),
});
