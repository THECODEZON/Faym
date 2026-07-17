import { SaleStatus } from '@prisma/client';
import prisma from '../prisma/client';
import { logger } from '../config/logger';

/**
 * Scheduled job: Reconciliation audit check.
 *
 * Runs daily by default.
 * Generates a summary of sales needing reconciliation and logs warnings
 * for any data inconsistencies.
 */
export async function runReconciliationCheckJob(): Promise<void> {
  const startTime = Date.now();
  logger.info('[JOB] Reconciliation check job started');

  try {
    // Count pending sales older than 7 days (potentially stale)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const stalePendingSales = await prisma.sale.count({
      where: {
        status: SaleStatus.PENDING,
        createdAt: { lt: sevenDaysAgo },
      },
    });

    // Count sales with advance but no reconciliation
    const unreconciled = await prisma.sale.count({
      where: {
        status: SaleStatus.PENDING,
        advancePayout: { isNot: null },
        reconciliationLog: null,
      },
    });

    // Check for wallet balance inconsistencies
    const negativeWallets = await prisma.wallet.count({
      where: { balance: { lt: 0 } },
    });

    const duration = Date.now() - startTime;

    if (stalePendingSales > 0) {
      logger.warn('[JOB] Stale pending sales detected', { count: stalePendingSales });
    }

    if (negativeWallets > 0) {
      logger.error('[JOB] Negative wallet balances detected!', { count: negativeWallets });
    }

    logger.info('[JOB] Reconciliation check complete', {
      stalePendingSales,
      unreconciledWithAdvance: unreconciled,
      negativeWallets,
      durationMs: duration,
    });
  } catch (error) {
    logger.error('[JOB] Reconciliation check job failed', {
      error: error instanceof Error ? error.message : error,
      durationMs: Date.now() - startTime,
    });
  }
}
