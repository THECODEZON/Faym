import {
  registerSchema,
} from '../../src/validators/auth.validator';
import {
  createSaleSchema,
} from '../../src/validators/sale.validator';
import { reconcileSchema } from '../../src/validators/reconciliation.validator';
import { withdrawSchema } from '../../src/validators/wallet.validator';

describe('Zod Validators', () => {
  describe('registerSchema', () => {
    it('should accept valid registration', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'Test User',
      });
      expect(result.success).toBe(true);
    });

    it('should reject weak password', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'weak',
        name: 'Test',
      });
      expect(result.success).toBe(false);
    });

    it('should reject invalid email', () => {
      const result = registerSchema.safeParse({
        email: 'not-an-email',
        password: 'SecurePass123!',
        name: 'Test',
      });
      expect(result.success).toBe(false);
    });

    it('should require name of at least 2 chars', () => {
      const result = registerSchema.safeParse({
        email: 'test@example.com',
        password: 'SecurePass123!',
        name: 'T',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('createSaleSchema', () => {
    it('should accept valid sale', () => {
      const result = createSaleSchema.safeParse({
        brandId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 1000,
        commission: 150,
      });
      expect(result.success).toBe(true);
    });

    it('should reject negative amount', () => {
      const result = createSaleSchema.safeParse({
        brandId: '550e8400-e29b-41d4-a716-446655440000',
        amount: -100,
        commission: 50,
      });
      expect(result.success).toBe(false);
    });

    it('should reject non-UUID brandId', () => {
      const result = createSaleSchema.safeParse({
        brandId: 'not-a-uuid',
        amount: 100,
        commission: 10,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('reconcileSchema', () => {
    it('should accept APPROVED', () => {
      const result = reconcileSchema.safeParse({
        saleId: '550e8400-e29b-41d4-a716-446655440000',
        status: 'APPROVED',
      });
      expect(result.success).toBe(true);
    });

    it('should accept REJECTED', () => {
      const result = reconcileSchema.safeParse({
        saleId: '550e8400-e29b-41d4-a716-446655440000',
        status: 'REJECTED',
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid status', () => {
      const result = reconcileSchema.safeParse({
        saleId: '550e8400-e29b-41d4-a716-446655440000',
        status: 'PENDING',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('withdrawSchema', () => {
    it('should accept positive amount', () => {
      const result = withdrawSchema.safeParse({ amount: 100.50 });
      expect(result.success).toBe(true);
    });

    it('should reject zero amount', () => {
      const result = withdrawSchema.safeParse({ amount: 0 });
      expect(result.success).toBe(false);
    });

    it('should reject negative amount', () => {
      const result = withdrawSchema.safeParse({ amount: -50 });
      expect(result.success).toBe(false);
    });
  });
});
