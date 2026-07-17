import { Prisma, ReconciliationLog } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * Reconciliation Log Repository — audit trail for admin reconciliation actions.
 */
export class ReconciliationRepository {
  /**
   * Create a reconciliation log entry within a transaction.
   */
  async create(
    data: Prisma.ReconciliationLogUncheckedCreateInput,
    tx?: Prisma.TransactionClient,
  ): Promise<ReconciliationLog> {
    const client = tx || prisma;
    return client.reconciliationLog.create({ data });
  }

  /**
   * Find reconciliation log by sale ID.
   */
  async findBySaleId(saleId: string): Promise<ReconciliationLog | null> {
    return prisma.reconciliationLog.findUnique({
      where: { saleId },
      include: { sale: true },
    });
  }

  /**
   * List all reconciliation logs with pagination.
   */
  async findAll(params: {
    adminId?: string;
    skip?: number;
    take?: number;
  }): Promise<{ logs: ReconciliationLog[]; total: number }> {
    const where: Prisma.ReconciliationLogWhereInput = {};
    if (params.adminId) where.adminId = params.adminId;

    const [logs, total] = await Promise.all([
      prisma.reconciliationLog.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: { sale: { include: { brand: true } } },
      }),
      prisma.reconciliationLog.count({ where }),
    ]);

    return { logs, total };
  }
}

export const reconciliationRepository = new ReconciliationRepository();
