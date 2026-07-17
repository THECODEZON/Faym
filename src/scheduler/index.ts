import cron from 'node-cron';
import { config } from '../config';
import { logger } from '../config/logger';

/**
 * Scheduled cron tasks registry.
 * Keeps references to all scheduled tasks for graceful shutdown.
 */
const tasks: cron.ScheduledTask[] = [];

/**
 * Start all scheduled jobs.
 *
 * Jobs:
 * 1. Advance Payout — processes 10% advance for pending sales
 * 2. Retry Failed — retries failed/cancelled payouts
 * 3. Reconciliation Check — daily reconciliation audit
 */
export function startScheduler(): void {
  if (config.isTest) {
    logger.info('Scheduler disabled in test environment');
    return;
  }

  logger.info('Starting scheduler...');

  // Job 1: Process advance payouts for pending sales
  const advanceJob = cron.schedule(config.cron.advancePayout, async () => {
    logger.info('Running advance payout job...');
    try {
      // Will be wired up in Phase 4
      const { runAdvancePayoutJob } = await import('../jobs/advancePayoutJob');
      await runAdvancePayoutJob();
    } catch (error) {
      logger.error('Advance payout job failed', { error });
    }
  });
  tasks.push(advanceJob);

  // Job 2: Retry failed payouts
  const retryJob = cron.schedule(config.cron.retryFailed, async () => {
    logger.info('Running retry failed payouts job...');
    try {
      const { runRetryFailedPayoutsJob } = await import('../jobs/retryFailedPayoutsJob');
      await runRetryFailedPayoutsJob();
    } catch (error) {
      logger.error('Retry failed payouts job failed', { error });
    }
  });
  tasks.push(retryJob);

  // Job 3: Daily reconciliation check
  const reconciliationJob = cron.schedule(config.cron.reconciliation, async () => {
    logger.info('Running reconciliation check job...');
    try {
      const { runReconciliationCheckJob } = await import('../jobs/reconciliationCheckJob');
      await runReconciliationCheckJob();
    } catch (error) {
      logger.error('Reconciliation check job failed', { error });
    }
  });
  tasks.push(reconciliationJob);

  logger.info('Scheduler started', {
    advancePayout: config.cron.advancePayout,
    retryFailed: config.cron.retryFailed,
    reconciliation: config.cron.reconciliation,
  });
}

/**
 * Stop all scheduled jobs for graceful shutdown.
 */
export function stopScheduler(): void {
  logger.info('Stopping scheduler...');
  for (const task of tasks) {
    task.stop();
  }
  tasks.length = 0;
  logger.info('Scheduler stopped');
}
