import { withdrawalService } from '../services/withdrawal.service';
import { WithdrawalStatus } from '@prisma/client';
import prisma from '../prisma/client';
import { logger } from '../config/logger';

/**
 * Scheduled job: Retry failed payout processing.
 *
 * Runs every 30 minutes by default.
 * Finds PROCESSING withdrawals that are stuck (older than 15 minutes)
 * and marks them as failed, triggering the recovery mechanism.
 */
export async function runRetryFailedPayoutsJob(): Promise<void> {
  const startTime = Date.now();
  logger.info('[JOB] Retry failed payouts job started');

  try {
    // Find stuck PROCESSING withdrawals older than 15 minutes
    const stuckThreshold = new Date(Date.now() - 15 * 60 * 1000);

    const stuckWithdrawals = await prisma.withdrawal.findMany({
      where: {
        status: WithdrawalStatus.PROCESSING,
        updatedAt: { lt: stuckThreshold },
      },
    });

    let recovered = 0;
    let errors = 0;

    for (const withdrawal of stuckWithdrawals) {
      try {
        await withdrawalService.handleFailedPayout(
          withdrawal.id,
          'Stuck in PROCESSING — auto-recovered by retry job',
        );
        recovered++;
      } catch (error) {
        errors++;
        logger.error('[JOB] Failed to recover stuck withdrawal', {
          withdrawalId: withdrawal.id,
          error: error instanceof Error ? error.message : error,
        });
      }
    }

    const duration = Date.now() - startTime;
    logger.info('[JOB] Retry failed payouts job completed', {
      stuckFound: stuckWithdrawals.length,
      recovered,
      errors,
      durationMs: duration,
    });
  } catch (error) {
    logger.error('[JOB] Retry failed payouts job failed', {
      error: error instanceof Error ? error.message : error,
      durationMs: Date.now() - startTime,
    });
  }
}
