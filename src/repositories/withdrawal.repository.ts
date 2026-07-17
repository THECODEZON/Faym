import { Prisma, Withdrawal, WithdrawalStatus } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * Withdrawal Repository — data access for withdrawal requests.
 *
 * 24-hour cooldown is enforced at the service layer by checking
 * the most recent completed withdrawal timestamp.
 */
export class WithdrawalRepository {
  /**
   * Create a withdrawal request.
   */
  async create(
    data: Prisma.WithdrawalUncheckedCreateInput,
    tx?: Prisma.TransactionClient,
  ): Promise<Withdrawal> {
    const client = tx || prisma;
    return client.withdrawal.create({ data });
  }

  /**
   * Find withdrawal by ID.
   */
  async findById(id: string): Promise<Withdrawal | null> {
    return prisma.withdrawal.findUnique({ where: { id } });
  }

  /**
   * Find the last completed or processing withdrawal for a user.
   * Used to enforce the 24-hour cooldown.
   */
  async findLastSuccessfulWithdrawal(userId: string): Promise<Withdrawal | null> {
    return prisma.withdrawal.findFirst({
      where: {
        userId,
        status: {
          in: [WithdrawalStatus.COMPLETED, WithdrawalStatus.PROCESSING, WithdrawalStatus.PENDING],
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Update withdrawal status.
   */
  async updateStatus(
    id: string,
    status: WithdrawalStatus,
    failedReason?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Withdrawal> {
    const client = tx || prisma;
    return client.withdrawal.update({
      where: { id },
      data: {
        status,
        failedReason,
        processedAt:
          status === WithdrawalStatus.COMPLETED || status === WithdrawalStatus.FAILED
            ? new Date()
            : undefined,
      },
    });
  }

  /**
   * Find all failed withdrawals for a user.
   */
  async findFailedByUserId(userId: string): Promise<Withdrawal[]> {
    return prisma.withdrawal.findMany({
      where: {
        userId,
        status: {
          in: [WithdrawalStatus.FAILED, WithdrawalStatus.CANCELLED, WithdrawalStatus.REJECTED],
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find all withdrawals by user with pagination.
   */
  async findByUserId(params: {
    userId: string;
    skip?: number;
    take?: number;
  }): Promise<{ withdrawals: Withdrawal[]; total: number }> {
    const where = { userId: params.userId };
    const [withdrawals, total] = await Promise.all([
      prisma.withdrawal.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.withdrawal.count({ where }),
    ]);

    return { withdrawals, total };
  }
}

export const withdrawalRepository = new WithdrawalRepository();
