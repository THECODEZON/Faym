import { SaleStatus, TransactionType, PayoutStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import prisma from '../prisma/client';
import { saleRepository } from '../repositories/sale.repository';
import { advancePayoutRepository } from '../repositories/advancePayout.repository';
import { walletRepository } from '../repositories/wallet.repository';
import { reconciliationRepository } from '../repositories/reconciliation.repository';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import { logger } from '../config/logger';
import { ReconcileInput } from '../validators/reconciliation.validator';

/**
 * Reconciliation Service — handles admin sale reconciliation.
 *
 * Business Rules:
 * 1. Admin can approve or reject a PENDING sale
 * 2. If APPROVED: final payout = commission - advance already paid
 * 3. If REJECTED: advance already paid becomes a negative adjustment (clawback)
 * 4. Each sale can only be reconciled once (unique constraint on reconciliation_logs.saleId)
 * 5. All operations are transactional with audit logging
 *
 * Concurrency Safety:
 * - Entire reconciliation runs in a DB transaction
 * - Wallet updates use optimistic locking
 * - Unique constraint prevents double reconciliation
 */
export class ReconciliationService {
  /**
   * Reconcile a sale — approve or reject.
   *
   * APPROVED flow:
   * 1. Update sale status to APPROVED
   * 2. Calculate remaining payout: commission - advance
   * 3. Credit remaining amount to user's wallet
   * 4. Log reconciliation
   *
   * REJECTED flow:
   * 1. Update sale status to REJECTED
   * 2. Calculate clawback: advance already paid
   * 3. Debit advance amount from user's wallet (negative adjustment)
   * 4. Update advance payout status to REJECTED
   * 5. Log reconciliation
   */
  async reconcileSale(adminId: string, input: ReconcileInput) {
    const sale = await saleRepository.findById(input.saleId);
    if (!sale) {
      throw new NotFoundError('Sale not found');
    }

    if (sale.status !== SaleStatus.PENDING) {
      throw new BadRequestError(
        `Sale is already ${sale.status}. Only PENDING sales can be reconciled.`,
      );
    }

    // Check if already reconciled
    const existingLog = await reconciliationRepository.findBySaleId(input.saleId);
    if (existingLog) {
      throw new ConflictError('Sale has already been reconciled');
    }

    // Get advance payout (may not exist if advance job hasn't run)
    const advancePayout = await advancePayoutRepository.findBySaleId(input.saleId);
    const advanceAmount = advancePayout
      ? new Decimal(advancePayout.amount.toString())
      : new Decimal(0);

    const newStatus = input.status as SaleStatus;

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Update sale status
        await tx.sale.update({
          where: { id: input.saleId },
          data: { status: newStatus },
        });

        let finalAmount = new Decimal(0);
        let adjustmentAmount = new Decimal(0);

        if (newStatus === SaleStatus.APPROVED) {
          // Final payout = commission - advance already paid
          finalAmount = new Decimal(sale.commission.toString()).minus(advanceAmount);

          if (finalAmount.greaterThan(0)) {
            // Credit remaining commission to wallet
            await walletRepository.creditBalance(
              sale.userId,
              finalAmount,
              TransactionType.FINAL_PAYOUT,
              sale.id,
              'SALE',
              `Final payout for approved sale ${sale.id} (commission: ${sale.commission}, advance: ${advanceAmount})`,
              tx,
            );
          }

          // Update advance payout status if exists
          if (advancePayout) {
            await advancePayoutRepository.updateStatus(
              advancePayout.id,
              PayoutStatus.COMPLETED,
              tx,
            );
          }
        } else if (newStatus === SaleStatus.REJECTED) {
          // Clawback: debit the advance already paid
          if (advanceAmount.greaterThan(0)) {
            adjustmentAmount = advanceAmount;

            await walletRepository.creditBalance(
              sale.userId,
              advanceAmount.negated(),
              TransactionType.NEGATIVE_ADJUSTMENT,
              sale.id,
              'SALE',
              `Negative adjustment for rejected sale ${sale.id} — clawback of advance payout`,
              tx,
            );

            // Update advance payout status
            if (advancePayout) {
              await advancePayoutRepository.updateStatus(
                advancePayout.id,
                PayoutStatus.REJECTED,
                tx,
              );
            }
          }
        }

        // Create audit log
        const log = await reconciliationRepository.create(
          {
            saleId: sale.id,
            adminId,
            previousStatus: SaleStatus.PENDING,
            newStatus,
            advanceAmount: advanceAmount,
            finalAmount: newStatus === SaleStatus.APPROVED ? finalAmount : undefined,
            adjustmentAmount: newStatus === SaleStatus.REJECTED ? adjustmentAmount : undefined,
            notes: input.notes,
          },
          tx,
        );

        return { log, finalAmount, adjustmentAmount };
      });

      logger.info('Sale reconciled', {
        saleId: input.saleId,
        adminId,
        newStatus,
        finalAmount: result.finalAmount.toString(),
        adjustmentAmount: result.adjustmentAmount.toString(),
      });

      return result;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new ConflictError('Sale has already been reconciled');
      }
      throw error;
    }
  }
}

export const reconciliationService = new ReconciliationService();
