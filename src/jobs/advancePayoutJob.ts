import { advancePayoutService } from '../services/advancePayout.service';
import { logger } from '../config/logger';

/**
 * Scheduled job: Process advance payouts for pending sales.
 *
 * Runs every hour by default (configurable via ADVANCE_PAYOUT_CRON).
 * Finds all PENDING sales without an advance payout and processes them.
 *
 * Idempotent — safe to run multiple times or concurrently.
 */
export async function runAdvancePayoutJob(): Promise<void> {
  const startTime = Date.now();
  logger.info('[JOB] Advance payout job started');

  try {
    const result = await advancePayoutService.runBatchAdvancePayout();
    const duration = Date.now() - startTime;

    logger.info('[JOB] Advance payout job completed', {
      ...result,
      durationMs: duration,
    });
  } catch (error) {
    logger.error('[JOB] Advance payout job failed', {
      error: error instanceof Error ? error.message : error,
      durationMs: Date.now() - startTime,
    });
  }
}
