import request from 'supertest';
import { prismaMock } from '../mocks/prisma.mock';

// Mock bcrypt
jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$12$hashedpassword'),
  compare: jest.fn().mockResolvedValue(true),
}));

// Mock jwt verify/sign
jest.mock('jsonwebtoken', () => {
  const original = jest.requireActual('jsonwebtoken');
  return {
    ...original,
    sign: jest.fn().mockReturnValue('mock-jwt-token'),
    verify: jest.fn().mockReturnValue({
      userId: 'user-1',
      email: 'user@payouts.com',
      role: 'USER',
    }),
  };
});

import { createApp } from '../../src/app';
import jwt from 'jsonwebtoken';

describe('Integration Tests — API Endpoints', () => {
  let app: any;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Auth Endpoints', () => {
    it('POST /api/v1/auth/register should create user and return 201', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      prismaMock.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'user@payouts.com',
        name: 'John Doe',
        role: 'USER',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prismaMock.wallet.findUnique.mockResolvedValue(null);
      prismaMock.wallet.create.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: 0,
        version: 0,
      });

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'user@payouts.com',
          password: 'Password123!',
          name: 'John Doe',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBe('mock-jwt-token');
      expect(res.body.data.user.email).toBe('user@payouts.com');
    });

    it('POST /api/v1/auth/login should authenticate and return 200', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'user@payouts.com',
        password: '$2a$12$hashedpassword',
        name: 'John Doe',
        role: 'USER',
        isActive: true,
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'user@payouts.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBe('mock-jwt-token');
    });
  });

  describe('Sales Endpoints', () => {
    it('POST /api/v1/sales should create sale and return 201', async () => {
      prismaMock.brand.findUnique.mockResolvedValue({ id: 'brand-1', name: 'TechCorp', isActive: true });
      prismaMock.sale.create.mockResolvedValue({
        id: 'sale-1',
        userId: 'user-1',
        brandId: 'brand-1',
        amount: 1000,
        commission: 150,
        status: 'PENDING',
      });

      const res = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', 'Bearer valid-token')
        .send({
          brandId: '550e8400-e29b-41d4-a716-446655440000',
          amount: 1000,
          commission: 150,
          description: 'Q1 sale',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('sale-1');
    });

    it('GET /api/v1/sales should return list of sales', async () => {
      prismaMock.sale.findMany.mockResolvedValue([
        { id: 'sale-1', amount: 1000, commission: 150, status: 'PENDING' },
      ]);
      prismaMock.sale.count.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/sales')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
    });
  });

  describe('Wallet & Withdrawal Endpoints', () => {
    it('GET /api/v1/wallet should return wallet balance', async () => {
      prismaMock.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: 250.50,
        version: 0,
      });

      const res = await request(app)
        .get('/api/v1/wallet')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Number(res.body.data.balance)).toBe(250.50);
    });

    it('POST /api/v1/withdraw should initiate withdrawal and return 201', async () => {
      // Mock cooldown check
      prismaMock.withdrawal.findFirst.mockResolvedValue(null);
      // Mock wallet balance check
      prismaMock.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: 500,
        version: 0,
      });

      // Mock transaction client methods
      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({ id: 'wallet-1', userId: 'user-1', balance: 500, version: 0 })
              .mockResolvedValueOnce({ id: 'wallet-1', userId: 'user-1', balance: 400, version: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          withdrawal: {
            create: jest.fn().mockResolvedValue({
              id: 'w-1',
              userId: 'user-1',
              amount: 100,
              status: 'PROCESSING',
            }),
          },
        };
        return cb(mockTx);
      });

      // Mock simulatePayoutProcessing in service prototype to prevent timers
      const WithdrawalService = require('../../src/services/withdrawal.service').WithdrawalService;
      (WithdrawalService.prototype as any).simulatePayoutProcessing = jest.fn();

      const res = await request(app)
        .post('/api/v1/withdraw')
        .set('Authorization', 'Bearer valid-token')
        .send({ amount: 100 });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.withdrawal.id).toBe('w-1');
    });
  });

  describe('Admin Operations', () => {
    beforeEach(() => {
      // Mock verify to return ADMIN role
      (jwt.verify as jest.Mock).mockReturnValue({
        userId: 'admin-1',
        email: 'admin@payouts.com',
        role: 'ADMIN',
      });
    });

    it('POST /api/v1/advance/run should trigger batch advance payout', async () => {
      prismaMock.sale.findMany.mockResolvedValue([
        { id: 'sale-1', userId: 'user-1', status: 'PENDING', commission: 150 },
      ]);
      prismaMock.advancePayout.findUnique.mockResolvedValue(null);
      prismaMock.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        userId: 'user-1',
        status: 'PENDING',
        commission: 150,
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          advancePayout: { create: jest.fn().mockResolvedValue({ id: 'payout-1' }) },
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: 0, version: 0 })
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: 15, version: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
        };
        return cb(mockTx);
      });

      const res = await request(app)
        .post('/api/v1/advance/run')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.processed).toBe(1);
    });

    it('POST /api/v1/reconciliation should reconcile sale and return 200', async () => {
      prismaMock.sale.findUnique.mockResolvedValue({
        id: 'sale-1',
        userId: 'user-1',
        status: 'PENDING',
        commission: 150,
        amount: 1000,
      });
      prismaMock.reconciliationLog.findUnique.mockResolvedValue(null);
      prismaMock.advancePayout.findUnique.mockResolvedValue({
        id: 'payout-1',
        amount: 15,
      });

      prismaMock.$transaction.mockImplementation(async (cb: any) => {
        const mockTx = {
          sale: { update: jest.fn().mockResolvedValue({ id: 'sale-1', status: 'APPROVED' }) },
          advancePayout: { update: jest.fn().mockResolvedValue({}) },
          wallet: {
            findUnique: jest.fn()
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: 15, version: 0 })
              .mockResolvedValueOnce({ id: 'w1', userId: 'user-1', balance: 150, version: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          walletTransaction: { create: jest.fn().mockResolvedValue({}) },
          reconciliationLog: {
            create: jest.fn().mockResolvedValue({
              id: 'log-1',
              saleId: 'sale-1',
              newStatus: 'APPROVED',
            }),
          },
        };
        return cb(mockTx);
      });

      const res = await request(app)
        .post('/api/v1/reconciliation')
        .set('Authorization', 'Bearer admin-token')
        .send({
          saleId: '550e8400-e29b-41d4-a716-446655440000',
          status: 'APPROVED',
          notes: 'Looks good',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.log.newStatus).toBe('APPROVED');
    });

    it('GET /api/v1/reports should return payout reports', async () => {
      prismaMock.sale.count.mockResolvedValue(10);
      prismaMock.advancePayout.count.mockResolvedValue(5);
      prismaMock.withdrawal.count.mockResolvedValue(2);
      prismaMock.sale.aggregate.mockResolvedValue({ _sum: { commission: 1500 } });
      prismaMock.advancePayout.aggregate.mockResolvedValue({ _sum: { amount: 150 } });
      prismaMock.withdrawal.aggregate.mockResolvedValue({ _sum: { amount: 200 } });

      const res = await request(app)
        .get('/api/v1/reports')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.sales.total).toBe(10);
    });
  });
});
