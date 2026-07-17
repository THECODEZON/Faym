import { z } from 'zod';

/**
 * Zod validation schemas for sale endpoints.
 */

export const createSaleSchema = z.object({
  brandId: z.string().uuid('Invalid brand ID'),
  amount: z.number().positive('Amount must be positive').max(999999999.99),
  commission: z.number().positive('Commission must be positive').max(999999999.99),
  description: z.string().max(500).optional(),
  externalRef: z.string().max(100).optional(),
});

export const updateSaleSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED'], {
    errorMap: () => ({ message: 'Status must be APPROVED or REJECTED' }),
  }),
});

export const saleIdParamsSchema = z.object({
  id: z.string().uuid('Invalid sale ID'),
});

export const listSalesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  brandId: z.string().uuid().optional(),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type UpdateSaleInput = z.infer<typeof updateSaleSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
