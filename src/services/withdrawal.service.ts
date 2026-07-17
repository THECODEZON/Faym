import { WithdrawalStatus, TransactionType } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../prisma/client';
import { withdrawalRepository } from '../repositories/withdrawal.repository';
import { walletRepository } from '../repositories/wallet.repository';
import { BadRequestError, NotFoundError, TooManyRequestsError } from '../utils/errors';
import { logger } from '../config/logger';

/**
 * Withdrawal Service — handles withdrawal requests with 24h cooldown
 * and failed payout recovery.
 *
 * Business Rules:
 * 1. Only one withdrawal allowed every 24 hours
 * 2. Amount must not exceed wallet balance
 * 3. If a withdrawal fails/cancelled/rejected → credit balance back
 * 4. User can retry failed withdrawals
 *
 * Concurrency Safety:
 * - Withdrawal creation in a DB transaction
 * - Wallet debit uses optimistic locking
 * - Row locking (SELECT FOR UPDATE) via Prisma transaction isolation
 */
export class WithdrawalService {
  /** Cooldown period in milliseconds (24 hours) */
  private readonly COOLDOWN_MS = 24 * 60 * 60 * 1000;

  /**
   * Request a new withdrawal.
   *
   * Steps:
   * 1. Check 24h cooldown
   * 2. Verify sufficient balance
   * 3. Debit wallet
   * 4. Create withdrawal record
   * 5. Simulate payout processing
   */
  async requestWithdrawal(userId: string, amount: number) {
    const withdrawAmount = new Decimal(amount);

    // Check 24h cooldown
    await this.enforceCooldown(userId);

    // Check balance
    const wallet = await walletRepository.findByUserId(userId);
    if (!wallet) {
      throw new NotFoundError('Wallet not found');
    }

    if (new Decimal(wallet.balance.toString()).lessThan(withdrawAmount)) {
      throw new BadRequestError(
        `Insufficient balance. Available: ${wallet.balance}, Requested: ${amount}`,
      );
    }

    const idempotencyKey = `withdrawal-${userId}-${uuidv4()}`;

    const result = await prisma.$transaction(async (tx) => {
      // Debit wallet
      const { wallet: updatedWallet, transaction } = await walletRepository.debitBalance(
        userId,
        withdrawAmount,
        TransactionType.WITHDRAWAL,
        idempotencyKey,
        'WITHDRAWAL',
        `Withdrawal of ${amount}`,
        tx,
      );

      // Create withdrawal record
      const withdrawal = await withdrawalRepository.create(
        {
          userId,
          amount: withdrawAmount,
          status: WithdrawalStatus.PROCESSING,
          idempotencyKey,
        },
        tx,
      );

      return { withdrawal, wallet: updatedWallet, transaction };
    });

    // Simulate async payout processing
    // In production, this would call a payment gateway
    this.simulatePayoutProcessing(result.withdrawal.id);

    logger.info('Withdrawal requested', {
      withdrawalId: result.withdrawal.id,
      userId,
      amount: amount.toString(),
    });

    return result;
  }

  /**
   * Retry a failed withdrawal.
   *
   * Re-debits wallet and updates the withdrawal status to PROCESSING.
   */
  async retryWithdrawal(userId: string, withdrawalId: string) {
    const withdrawal = await withdrawalRepository.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal not found');
    }

    if (withdrawal.userId !== userId) {
      throw new NotFoundError('Withdrawal not found');
    }

    const retryableStatuses: WithdrawalStatus[] = [
      WithdrawalStatus.FAILED,
      WithdrawalStatus.CANCELLED,
      WithdrawalStatus.REJECTED,
    ];

    if (!retryableStatuses.includes(withdrawal.status)) {
      throw new BadRequestError(
        `Cannot retry withdrawal with status ${withdrawal.status}. Only FAILED, CANCELLED, or REJECTED withdrawals can be retried.`,
      );
    }

    // Check balance
    const wallet = await walletRepository.findByUserId(userId);
    if (!wallet) {
      throw new NotFoundError('Wallet not found');
    }

    const withdrawAmount = new Decimal(withdrawal.amount.toString());

    if (new Decimal(wallet.balance.toString()).lessThan(withdrawAmount)) {
      throw new BadRequestError(
        `Insufficient balance for retry. Available: ${wallet.balance}, Required: ${withdrawal.amount}`,
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Debit wallet again
      const { wallet: updatedWallet } = await walletRepository.debitBalance(
        userId,
        withdrawAmount,
        TransactionType.WITHDRAWAL,
        withdrawal.id,
        'WITHDRAWAL_RETRY',
        `Retry withdrawal ${withdrawal.id}`,
        tx,
      );

      // Update withdrawal status
      const updatedWithdrawal = await withdrawalRepository.updateStatus(
        withdrawal.id,
        WithdrawalStatus.PROCESSING,
        undefined,
        tx,
      );

      return { withdrawal: updatedWithdrawal, wallet: updatedWallet };
    });

    // Simulate processing
    this.simulatePayoutProcessing(result.withdrawal.id);

    logger.info('Withdrawal retry requested', {
      withdrawalId: withdrawal.id,
      userId,
      amount: withdrawal.amount.toString(),
    });

    return result;
  }

  /**
   * Handle failed payout — credit balance back to user.
   *
   * Called when a withdrawal payout fails/cancelled/rejected.
   * This is the "failed recovery" mechanism.
   */
  async handleFailedPayout(withdrawalId: string, reason: string): Promise<void> {
    const withdrawal = await withdrawalRepository.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal not found');
    }

    if (withdrawal.status !== WithdrawalStatus.PROCESSING) {
      logger.warn('Withdrawal not in PROCESSING state', {
        withdrawalId,
        status: withdrawal.status,
      });
      return;
    }

    const withdrawAmount = new Decimal(withdrawal.amount.toString());

    await prisma.$transaction(async (tx) => {
      // Credit balance back
      await walletRepository.creditBalance(
        withdrawal.userId,
        withdrawAmount,
        TransactionType.FAILED_RECOVERY,
        withdrawal.id,
        'WITHDRAWAL',
        `Failed payout recovery — ${reason}`,
        tx,
      );

      // Update withdrawal status
      await withdrawalRepository.updateStatus(withdrawal.id, WithdrawalStatus.FAILED, reason, tx);
    });

    logger.info('Failed payout recovered', {
      withdrawalId,
      userId: withdrawal.userId,
      amount: withdrawAmount.toString(),
      reason,
    });
  }

  /**
   * Enforce 24-hour withdrawal cooldown.
   */
  private async enforceCooldown(userId: string): Promise<void> {
    const lastWithdrawal = await withdrawalRepository.findLastSuccessfulWithdrawal(userId);
    if (!lastWithdrawal) return;

    const timeSinceLast = Date.now() - lastWithdrawal.createdAt.getTime();
    if (timeSinceLast < this.COOLDOWN_MS) {
      const remainingMs = this.COOLDOWN_MS - timeSinceLast;
      const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
      throw new TooManyRequestsError(
        `Withdrawal cooldown active. You can withdraw again in approximately ${remainingHours} hour(s).`,
      );
    }
  }

  /**
   * Simulate payout processing (payment gateway mock).
   *
   * In production, this would be replaced with an actual payment
   * gateway integration (Stripe, PayPal, etc.) using webhooks
   * for async status updates.
   */
  private simulatePayoutProcessing(withdrawalId: string): void {
    setTimeout(async () => {
      try {
        // Simulate 90% success rate
        const isSuccess = Math.random() > 0.1;

        if (isSuccess) {
          await withdrawalRepository.updateStatus(withdrawalId, WithdrawalStatus.COMPLETED);
          logger.info('Simulated payout completed', { withdrawalId });
        } else {
          await this.handleFailedPayout(withdrawalId, 'Simulated payment gateway failure');
          logger.warn('Simulated payout failed', { withdrawalId });
        }
      } catch (error) {
        logger.error('Error in simulated payout processing', { withdrawalId, error });
      }
    }, 5000); // 5 second delay to simulate processing
  }
}

export const withdrawalService = new WithdrawalService();
