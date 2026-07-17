import { prismaMock } from '../mocks/prisma.mock';

jest.mock('../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { AdvancePayoutService } from '../../src/services/advancePayout.service';
import { Decimal } from '@prisma/client/runtime/library';

describe('AdvancePayoutService', () => {
  let service: AdvancePayoutService;

  beforeEach(() => {
    service = new AdvancePayoutService();
    jest.clearAllMocks();
  });

  describe('processAdvanceForSale', () => {
    it('should process 10% advance for a pending sale', async () => {
      const saleId = 'sale-1';
      const mockSale = {
        id: saleId,
        userId: 'user-1',
        status: 'PENDING',
        commission: new Decimal(150),
        amount: new Decimal(1000),
      };

      // No existing advance
      prismaMock.advancePayout.findUnique.mockResolvedValue(null);
      prismaMock.sale.findUnique.mockResolvedValue(mockSale);

      // Transaction mock
      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          advancePayout: { create: jest.fn().mockResolvedValue({ id: 'payout-1' }) },
          wallet: {
            findUnique: jest.fn().mockResolvedValue({
              id: 'wallet-1',
              userId: 'user-1',
              balance: new Decimal(0),
              version: 0,
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
        };
        // Re-mock findUnique to return updated wallet
        mockTx.wallet.findUnique
          .mockResolvedValueOnce({
            id: 'wallet-1',
            userId: 'user-1',
            balance: new Decimal(0),
            version: 0,
          })
          .mockResolvedValueOnce({
            id: 'wallet-1',
            userId: 'user-1',
            balance: new Decimal(15),
            version: 1,
          });

        return cb(mockTx);
      });

      await service.processAdvanceForSale(saleId);

      // Verify the sale was looked up
      expect(prismaMock.sale.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: saleId } }),
      );
    });

    it('should skip if advance already exists (idempotency)', async () => {
      prismaMock.advancePayout.findUnique.mockResolvedValue({
        id: 'existing-payout',
        saleId: 'sale-1',
      });

      await service.processAdvanceForSale('sale-1');

      // Should not attempt transaction
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('should skip non-PENDING sales', async () => {
      prismaMock.advancePayout.findUnique.mockResolvedValue(null);
      prismaMock.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        status: 'APPROVED',
        commission: new Decimal(100),
      });

      await service.processAdvanceForSale('sale-1');

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('should handle concurrent duplicate gracefully (P2002)', async () => {
      prismaMock.advancePayout.findUnique.mockResolvedValue(null);
      prismaMock.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        userId: 'user-1',
        status: 'PENDING',
        commission: new Decimal(100),
      });

      // Simulate Prisma unique constraint violation
      prismaMock.$transaction.mockRejectedValue(
        Object.assign(new Error('Unique constraint'), { code: 'P2002' }),
      );

      // Should NOT throw — handles gracefully
      await expect(service.processAdvanceForSale('sale-1')).resolves.not.toThrow();
    });
  });

  describe('runBatchAdvancePayout', () => {
    it('should process all pending sales without advance', async () => {
      const mockSales = [
        { id: 'sale-1', userId: 'user-1', status: 'PENDING', commission: new Decimal(100) },
        { id: 'sale-2', userId: 'user-1', status: 'PENDING', commission: new Decimal(200) },
      ];

      prismaMock.sale.findMany.mockResolvedValue(mockSales);

      // Mock processAdvanceForSale to succeed
      const spy = jest.spyOn(service, 'processAdvanceForSale').mockResolvedValue();

      const result = await service.runBatchAdvancePayout();

      expect(spy).toHaveBeenCalledTimes(2);
      expect(result.processed).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should continue processing even if one sale fails', async () => {
      const mockSales = [
        { id: 'sale-1', userId: 'user-1', status: 'PENDING', commission: new Decimal(100) },
        { id: 'sale-2', userId: 'user-1', status: 'PENDING', commission: new Decimal(200) },
      ];

      prismaMock.sale.findMany.mockResolvedValue(mockSales);

      jest
        .spyOn(service, 'processAdvanceForSale')
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(new Error('DB error'));

      const result = await service.runBatchAdvancePayout();

      expect(result.processed).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
    });
  });
});
