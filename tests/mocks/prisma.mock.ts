/**
 * Prisma mock for unit testing.
 *
 * Provides a mock PrismaClient that can be used in service/repository tests
 * without hitting the actual database.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MockFn = jest.Mock<any, any>;

const createModelMock = () => ({
  create: jest.fn() as MockFn,
  findUnique: jest.fn() as MockFn,
  findFirst: jest.fn() as MockFn,
  findMany: jest.fn() as MockFn,
  count: jest.fn() as MockFn,
  update: jest.fn() as MockFn,
  updateMany: jest.fn() as MockFn,
  delete: jest.fn() as MockFn,
  aggregate: jest.fn() as MockFn,
});

interface PrismaMock {
  user: ReturnType<typeof createModelMock>;
  brand: ReturnType<typeof createModelMock>;
  sale: ReturnType<typeof createModelMock>;
  advancePayout: ReturnType<typeof createModelMock>;
  wallet: ReturnType<typeof createModelMock>;
  walletTransaction: ReturnType<typeof createModelMock>;
  withdrawal: ReturnType<typeof createModelMock>;
  reconciliationLog: ReturnType<typeof createModelMock>;
  $transaction: MockFn;
  $disconnect: MockFn;
}

export const prismaMock: PrismaMock = {
  user: createModelMock(),
  brand: createModelMock(),
  sale: createModelMock(),
  advancePayout: createModelMock(),
  wallet: createModelMock(),
  walletTransaction: createModelMock(),
  withdrawal: createModelMock(),
  reconciliationLog: createModelMock(),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  $transaction: jest.fn((callback: (tx: any) => Promise<any>) => callback(prismaMock as any)),
  $disconnect: jest.fn(),
};

// Mock the Prisma client module
jest.mock('../../src/prisma/client', () => ({
  __esModule: true,
  default: prismaMock,
}));

export default prismaMock;
