import { prismaMock } from '../mocks/prisma.mock';

jest.mock('../../src/config/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { WithdrawalService } from '../../src/services/withdrawal.service';
import { Decimal } from '@prisma/client/runtime/library';

describe('WithdrawalService', () => {
  let service: WithdrawalService;

  beforeAll(() => {
    // Mock the simulated async payout processing to prevent setTimeout leaks in Jest
    (WithdrawalService.prototype as any).simulatePayoutProcessing = jest.fn();
  });

  beforeEach(() => {
    service = new WithdrawalService();
    jest.clearAllMocks();
  });

  describe('requestWithdrawal', () => {
    it('should enforce 24h cooldown', async () => {
      // Last withdrawal was 1 hour ago
      prismaMock.withdrawal.findFirst.mockResolvedValue({
        id: 'w-1',
        userId: 'user-1',
        createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000), // 1 hour ago
        status: 'COMPLETED',
      });

      await expect(
        service.requestWithdrawal('user-1', 100),
      ).rejects.toThrow('Withdrawal cooldown active');
    });

    it('should allow withdrawal after 24h cooldown', async () => {
      // Last withdrawal was 25 hours ago
      prismaMock.withdrawal.findFirst.mockResolvedValue({
        id: 'w-1',
        userId: 'user-1',
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000), // 25 hours ago
        status: 'COMPLETED',
      });

      prismaMock.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: new Decimal(500),
        version: 0,
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(500), version: 0,
              })
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(400), version: 1,
              }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          withdrawal: {
            create: jest.fn().mockResolvedValue({
              id: 'w-2', userId: 'user-1', amount: new Decimal(100), status: 'PROCESSING',
            }),
          },
        };
        return cb(mockTx);
      });

      const result = await service.requestWithdrawal('user-1', 100);
      expect(result.withdrawal.status).toBe('PROCESSING');
    });

    it('should reject withdrawal exceeding balance', async () => {
      prismaMock.withdrawal.findFirst.mockResolvedValue(null); // No previous withdrawal

      prismaMock.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: new Decimal(50),
        version: 0,
      });

      await expect(
        service.requestWithdrawal('user-1', 100),
      ).rejects.toThrow('Insufficient balance');
    });

    it('should allow first-ever withdrawal (no cooldown)', async () => {
      prismaMock.withdrawal.findFirst.mockResolvedValue(null);

      prismaMock.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: new Decimal(500),
        version: 0,
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(500), version: 0,
              })
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(400), version: 1,
              }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          withdrawal: {
            create: jest.fn().mockResolvedValue({
              id: 'w-1', userId: 'user-1', amount: new Decimal(100), status: 'PROCESSING',
            }),
          },
        };
        return cb(mockTx);
      });

      const result = await service.requestWithdrawal('user-1', 100);
      expect(result.withdrawal.id).toBe('w-1');
    });
  });

  describe('handleFailedPayout', () => {
    it('should credit balance back on failed payout', async () => {
      prismaMock.withdrawal.findUnique.mockResolvedValue({
        id: 'w-1',
        userId: 'user-1',
        amount: new Decimal(100),
        status: 'PROCESSING',
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(0), version: 1,
              })
              .mockResolvedValueOnce({
                id: 'wallet-1', userId: 'user-1', balance: new Decimal(100), version: 2,
              }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          withdrawal: {
            update: jest.fn().mockResolvedValue({
              id: 'w-1', status: 'FAILED',
            }),
          },
        };
        return cb(mockTx);
      });

      await service.handleFailedPayout('w-1', 'Payment gateway error');

      expect(prismaMock.$transaction).toHaveBeenCalled();
    });

    it('should skip recovery if withdrawal not in PROCESSING state', async () => {
      prismaMock.withdrawal.findUnique.mockResolvedValue({
        id: 'w-1',
        userId: 'user-1',
        amount: new Decimal(100),
        status: 'COMPLETED',
      });

      await service.handleFailedPayout('w-1', 'Already completed');

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('retryWithdrawal', () => {
    it('should reject retry for non-failed withdrawal', async () => {
      prismaMock.withdrawal.findUnique.mockResolvedValue({
        id: 'w-1',
        userId: 'user-1',
        amount: new Decimal(100),
        status: 'COMPLETED',
      });

      await expect(
        service.retryWithdrawal('user-1', 'w-1'),
      ).rejects.toThrow('Cannot retry withdrawal');
    });

    it('should reject retry for different user', async () => {
      prismaMock.withdrawal.findUnique.mockResolvedValue({
        id: 'w-1',
        userId: 'user-2', // Different user
        amount: new Decimal(100),
        status: 'FAILED',
      });

      await expect(
        service.retryWithdrawal('user-1', 'w-1'),
      ).rejects.toThrow('Withdrawal not found');
    });
  });
});
