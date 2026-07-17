import { prismaMock } from '../mocks/prisma.mock';

jest.mock('../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { ReconciliationService } from '../../src/services/reconciliation.service';
import { Decimal } from '@prisma/client/runtime/library';

describe('ReconciliationService', () => {
  let service: ReconciliationService;

  beforeEach(() => {
    service = new ReconciliationService();
    jest.clearAllMocks();
  });

  describe('reconcileSale', () => {
    const mockSale = {
      id: 'sale-1',
      userId: 'user-1',
      status: 'PENDING',
      commission: new Decimal(150),
      amount: new Decimal(1000),
    };

    it('should approve sale and credit remaining commission', async () => {
      prismaMock.sale.findUnique.mockResolvedValue(mockSale);
      prismaMock.reconciliationLog.findUnique.mockResolvedValue(null);
      prismaMock.advancePayout.findUnique.mockResolvedValue({
        id: 'payout-1',
        amount: new Decimal(15), // 10% of 150
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          sale: { update: jest.fn().mockResolvedValue({ ...mockSale, status: 'APPROVED' }) },
          advancePayout: { update: jest.fn().mockResolvedValue({}) },
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: new Decimal(15), version: 0 })
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: new Decimal(150), version: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          reconciliationLog: {
            create: jest.fn().mockResolvedValue({
              id: 'log-1',
              saleId: 'sale-1',
              newStatus: 'APPROVED',
              finalAmount: new Decimal(135),
            }),
          },
        };
        return cb(mockTx);
      });

      const result = await service.reconcileSale('admin-1', {
        saleId: 'sale-1',
        status: 'APPROVED',
      });

      // Final payout should be commission (150) - advance (15) = 135
      expect(result.finalAmount.toString()).toBe('135');
    });

    it('should reject sale and clawback advance', async () => {
      prismaMock.sale.findUnique.mockResolvedValue(mockSale);
      prismaMock.reconciliationLog.findUnique.mockResolvedValue(null);
      prismaMock.advancePayout.findUnique.mockResolvedValue({
        id: 'payout-1',
        amount: new Decimal(15),
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          sale: { update: jest.fn().mockResolvedValue({ ...mockSale, status: 'REJECTED' }) },
          advancePayout: { update: jest.fn().mockResolvedValue({}) },
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: new Decimal(15), version: 0 })
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: new Decimal(0), version: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          reconciliationLog: {
            create: jest.fn().mockResolvedValue({
              id: 'log-1',
              saleId: 'sale-1',
              newStatus: 'REJECTED',
              adjustmentAmount: new Decimal(15),
            }),
          },
        };
        return cb(mockTx);
      });

      const result = await service.reconcileSale('admin-1', {
        saleId: 'sale-1',
        status: 'REJECTED',
      });

      // Clawback should equal advance amount (15)
      expect(result.adjustmentAmount.toString()).toBe('15');
    });

    it('should reject reconciliation of non-PENDING sale', async () => {
      prismaMock.sale.findUnique.mockResolvedValue({
        ...mockSale,
        status: 'APPROVED',
      });

      await expect(
        service.reconcileSale('admin-1', { saleId: 'sale-1', status: 'APPROVED' }),
      ).rejects.toThrow('Only PENDING sales can be reconciled');
    });

    it('should reject double reconciliation', async () => {
      prismaMock.sale.findUnique.mockResolvedValue(mockSale);
      prismaMock.reconciliationLog.findUnique.mockResolvedValue({
        id: 'existing-log',
        saleId: 'sale-1',
      });

      await expect(
        service.reconcileSale('admin-1', { saleId: 'sale-1', status: 'APPROVED' }),
      ).rejects.toThrow('already been reconciled');
    });

    it('should handle sale not found', async () => {
      prismaMock.sale.findUnique.mockResolvedValue(null);

      await expect(
        service.reconcileSale('admin-1', { saleId: 'nonexistent', status: 'APPROVED' }),
      ).rejects.toThrow('Sale not found');
    });
  });
});
