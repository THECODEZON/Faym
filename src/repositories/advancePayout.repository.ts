import { Prisma, AdvancePayout, PayoutStatus } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * Advance Payout Repository — data access for advance payout records.
 *
 * The unique constraint on `saleId` in the schema guarantees that
 * no sale can receive more than one advance payout, even under
 * concurrent execution.
 */
export class AdvancePayoutRepository {
  /**
   * Create an advance payout within a transaction.
   * The unique constraint on saleId provides DB-level idempotency.
   */
  async create(
    data: Prisma.AdvancePayoutUncheckedCreateInput,
    tx?: Prisma.TransactionClient,
  ): Promise<AdvancePayout> {
    const client = tx || prisma;
    return client.advancePayout.create({ data });
  }

  /**
   * Find advance payout by sale ID.
   */
  async findBySaleId(saleId: string): Promise<AdvancePayout | null> {
    return prisma.advancePayout.findUnique({ where: { saleId } });
  }

  /**
   * Find advance payout by idempotency key.
   */
  async findByIdempotencyKey(key: string): Promise<AdvancePayout | null> {
    return prisma.advancePayout.findUnique({ where: { idempotencyKey: key } });
  }

  /**
   * Update advance payout status.
   */
  async updateStatus(
    id: string,
    status: PayoutStatus,
    tx?: Prisma.TransactionClient,
  ): Promise<AdvancePayout> {
    const client = tx || prisma;
    return client.advancePayout.update({
      where: { id },
      data: {
        status,
        processedAt: status === PayoutStatus.COMPLETED ? new Date() : undefined,
      },
    });
  }

  /**
   * Find all failed advance payouts for retry.
   */
  async findFailed(): Promise<AdvancePayout[]> {
    return prisma.advancePayout.findMany({
      where: {
        status: { in: [PayoutStatus.FAILED, PayoutStatus.CANCELLED] },
      },
      include: { sale: true },
    });
  }
}

export const advancePayoutRepository = new AdvancePayoutRepository();
