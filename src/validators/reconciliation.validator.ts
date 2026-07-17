import { z } from 'zod';

/**
 * Zod validation schemas for reconciliation endpoints.
 */

export const reconcileSchema = z.object({
  saleId: z.string().uuid('Invalid sale ID'),
  status: z.enum(['APPROVED', 'REJECTED'], {
    errorMap: () => ({ message: 'Reconciliation status must be APPROVED or REJECTED' }),
  }),
  notes: z.string().max(1000).optional(),
});

export type ReconcileInput = z.infer<typeof reconcileSchema>;
