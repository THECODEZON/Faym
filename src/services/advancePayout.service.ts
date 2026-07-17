import { PayoutStatus, TransactionType, SaleStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import prisma from '../prisma/client';
import { saleRepository } from '../repositories/sale.repository';
import { advancePayoutRepository } from '../repositories/advancePayout.repository';
import { walletRepository } from '../repositories/wallet.repository';
import { NotFoundError } from '../utils/errors';
import { logger } from '../config/logger';

/**
 * Advance Payout Service — handles the 10% advance payout business logic.
 *
 * Critical Business Rules:
 * 1. Every PENDING sale receives a 10% advance on its commission
 * 2. An advance MUST NEVER be paid twice for the same sale
 * 3. Idempotency is enforced at both application AND database level
 *
 * Idempotency Strategy:
 * - Application level: Check if advance already exists before processing
 * - Database level: UNIQUE constraint on advance_payouts.saleId
 * - Idempotency key: Deterministic key derived from saleId
 *
 * Concurrency Safety:
 * - Entire operation runs within a Prisma interactive transaction
 * - Wallet updates use optimistic locking (version field)
 * - If concurrent execution hits the unique constraint, it's caught and logged
 */
export class AdvancePayoutService {
  /** Advance payout percentage of commission */
  private readonly ADVANCE_RATE = 0.1;

  /**
   * Process advance payout for a single sale.
   *
   * Steps:
   * 1. Verify sale exists and is PENDING
   * 2. Check no advance already exists (idempotency)
   * 3. Calculate 10% of commission
   * 4. Create advance payout record
   * 5. Credit user's wallet
   * 6. Record ledger transaction
   *
   * All within a single database transaction.
   */
  async processAdvanceForSale(saleId: string): Promise<void> {
    // Pre-flight check: skip if advance already exists
    const existing = await advancePayoutRepository.findBySaleId(saleId);
    if (existing) {
      logger.info('Advance payout already exists, skipping', { saleId });
      return;
    }

    const sale = await saleRepository.findById(saleId);
    if (!sale) {
      throw new NotFoundError(`Sale ${saleId} not found`);
    }

    if (sale.status !== SaleStatus.PENDING) {
      logger.info('Sale is not PENDING, skipping advance', { saleId, status: sale.status });
      return;
    }

    const advanceAmount = new Decimal(sale.commission.toString()).times(this.ADVANCE_RATE);
    const idempotencyKey = `advance-${saleId}`;

    try {
      await prisma.$transaction(async (tx) => {
        // Create advance payout record
        // Unique constraint on saleId prevents duplicates even under concurrency
        const payout = await advancePayoutRepository.create(
          {
            saleId: sale.id,
            userId: sale.userId,
            amount: advanceAmount,
            status: PayoutStatus.COMPLETED,
            idempotencyKey,
            processedAt: new Date(),
          },
          tx,
        );

        // Credit user's wallet
        await walletRepository.creditBalance(
          sale.userId,
          advanceAmount,
          TransactionType.ADVANCE_CREDIT,
          sale.id,
          'SALE',
          `10% advance payout for sale ${sale.id}`,
          tx,
        );

        logger.info('Advance payout processed', {
          saleId: sale.id,
          userId: sale.userId,
          amount: advanceAmount.toString(),
          payoutId: payout.id,
        });
      });
    } catch (error: unknown) {
      // Handle unique constraint violation (concurrent execution)
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        logger.warn('Duplicate advance payout attempt caught by DB constraint', { saleId });
        return;
      }
      throw error;
    }
  }

  /**
   * Batch process advance payouts for ALL pending sales without an advance.
   * Called by the scheduler cron job.
   *
   * Returns a summary of processed, skipped, and failed sales.
   */
  async runBatchAdvancePayout(): Promise<{
    processed: number;
    skipped: number;
    failed: number;
    errors: string[];
  }> {
    const pendingSales = await saleRepository.findPendingSalesWithoutAdvance();

    logger.info('Starting batch advance payout', { totalPending: pendingSales.length });

    let processed = 0;
    const skipped = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const sale of pendingSales) {
      try {
        await this.processAdvanceForSale(sale.id);
        processed++;
      } catch (error: unknown) {
        failed++;
        const message = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`Sale ${sale.id}: ${message}`);
        logger.error('Failed to process advance for sale', { saleId: sale.id, error: message });
      }
    }

    const summary = { processed, skipped, failed, errors };
    logger.info('Batch advance payout complete', summary);

    return summary;
  }
}

export const advancePayoutService = new AdvancePayoutService();
