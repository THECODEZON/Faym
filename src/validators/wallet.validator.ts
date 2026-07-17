import { z } from 'zod';

/**
 * Zod validation schemas for wallet and withdrawal endpoints.
 */

export const withdrawSchema = z.object({
  amount: z.number().positive('Withdrawal amount must be positive').max(999999999.99),
});

export const withdrawIdParamsSchema = z.object({
  id: z.string().uuid('Invalid withdrawal ID'),
});

export const transactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  type: z
    .enum([
      'ADVANCE_CREDIT',
      'FINAL_PAYOUT',
      'NEGATIVE_ADJUSTMENT',
      'WITHDRAWAL',
      'WITHDRAWAL_REVERSAL',
      'FAILED_RECOVERY',
    ])
    .optional(),
});

export type WithdrawInput = z.infer<typeof withdrawSchema>;
export type TransactionsQuery = z.infer<typeof transactionsQuerySchema>;
