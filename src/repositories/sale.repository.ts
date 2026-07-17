import { Prisma, Sale, SaleStatus } from '@prisma/client';
import prisma from '../prisma/client';

/**
 * Sale Repository — data access for sales with status lifecycle management.
 */
export class SaleRepository {
  /**
   * Create a new sale.
   */
  async create(data: Prisma.SaleUncheckedCreateInput): Promise<Sale> {
    return prisma.sale.create({
      data,
      include: { brand: true },
    });
  }

  /**
   * Find a sale by ID with relations.
   */
  async findById(id: string): Promise<Sale | null> {
    return prisma.sale.findUnique({
      where: { id },
      include: {
        brand: true,
        advancePayout: true,
        reconciliationLog: true,
      },
    });
  }

  /**
   * Find sales by user ID with pagination and filtering.
   */
  async findByUserId(params: {
    userId: string;
    status?: SaleStatus;
    brandId?: string;
    skip?: number;
    take?: number;
  }): Promise<{ sales: Sale[]; total: number }> {
    const where: Prisma.SaleWhereInput = { userId: params.userId };
    if (params.status) where.status = params.status;
    if (params.brandId) where.brandId = params.brandId;

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: { brand: true, advancePayout: true },
      }),
      prisma.sale.count({ where }),
    ]);

    return { sales, total };
  }

  /**
   * Find all pending sales that have NOT received an advance payout.
   * This is the core query for the advance payout batch job.
   */
  async findPendingSalesWithoutAdvance(): Promise<Sale[]> {
    return prisma.sale.findMany({
      where: {
        status: SaleStatus.PENDING,
        advancePayout: null, // No advance payout record exists
      },
      include: { user: true, brand: true },
    });
  }

  /**
   * Update sale status.
   */
  async updateStatus(id: string, status: SaleStatus): Promise<Sale> {
    return prisma.sale.update({
      where: { id },
      data: { status },
      include: { brand: true, advancePayout: true },
    });
  }

  /**
   * Find all sales (admin view) with pagination.
   */
  async findAll(params: {
    status?: SaleStatus;
    skip?: number;
    take?: number;
  }): Promise<{ sales: Sale[]; total: number }> {
    const where: Prisma.SaleWhereInput = {};
    if (params.status) where.status = params.status;

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
        include: { brand: true, user: true, advancePayout: true },
      }),
      prisma.sale.count({ where }),
    ]);

    return { sales, total };
  }
}

export const saleRepository = new SaleRepository();
