import { Sale, SaleStatus } from '@prisma/client';
import { saleRepository } from '../repositories/sale.repository';
import { brandRepository } from '../repositories/brand.repository';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { logger } from '../config/logger';
import { CreateSaleInput, ListSalesQuery } from '../validators/sale.validator';
import { paginate } from '../utils/response';

/**
 * Sale Service — manages the sales lifecycle.
 *
 * Business Rules:
 * 1. All sales start as PENDING
 * 2. Commission must not exceed the sale amount
 * 3. Brand must exist and be active
 * 4. Status transitions are validated
 */
export class SaleService {
  /**
   * Create a new sale.
   */
  async createSale(userId: string, input: CreateSaleInput): Promise<Sale> {
    // Validate brand exists
    const brand = await brandRepository.findById(input.brandId);
    if (!brand) {
      throw new NotFoundError('Brand not found');
    }
    if (!brand.isActive) {
      throw new BadRequestError('Brand is not active');
    }

    // Validate commission does not exceed amount
    if (input.commission > input.amount) {
      throw new BadRequestError('Commission cannot exceed sale amount');
    }

    const sale = await saleRepository.create({
      userId,
      brandId: input.brandId,
      amount: input.amount,
      commission: input.commission,
      status: SaleStatus.PENDING,
      description: input.description,
      externalRef: input.externalRef,
    });

    logger.info('Sale created', { saleId: sale.id, userId, amount: input.amount });

    return sale;
  }

  /**
   * Get a sale by ID.
   */
  async getSaleById(saleId: string, userId?: string): Promise<Sale> {
    const sale = await saleRepository.findById(saleId);
    if (!sale) {
      throw new NotFoundError('Sale not found');
    }

    // If userId provided, verify ownership
    if (userId && sale.userId !== userId) {
      throw new NotFoundError('Sale not found');
    }

    return sale;
  }

  /**
   * List sales for a user with pagination and filtering.
   */
  async listSales(userId: string, query: ListSalesQuery) {
    const { skip, take } = paginate(query.page, query.limit, 0);

    const { sales, total } = await saleRepository.findByUserId({
      userId,
      status: query.status as SaleStatus | undefined,
      brandId: query.brandId,
      skip,
      take,
    });

    const paginationMeta = paginate(query.page, query.limit, total).meta;

    return { sales, meta: paginationMeta };
  }

  /**
   * List all sales (admin view).
   */
  async listAllSales(query: ListSalesQuery) {
    const { skip, take } = paginate(query.page, query.limit, 0);

    const { sales, total } = await saleRepository.findAll({
      status: query.status as SaleStatus | undefined,
      skip,
      take,
    });

    const paginationMeta = paginate(query.page, query.limit, total).meta;

    return { sales, meta: paginationMeta };
  }
}

export const saleService = new SaleService();
