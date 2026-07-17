import { Prisma, Wallet, WalletTransaction, TransactionType } from '@prisma/client';
import prisma from '../prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Wallet Repository — data access for wallet and ledger operations.
 *
 * Critical design decisions:
 * - Optimistic locking via `version` field prevents concurrent balance corruption
 * - All mutations are within transactions for atomicity
 * - Wallet transactions (ledger) are append-only/immutable
 */
export class WalletRepository {
  /**
   * Find or create wallet for a user.
   */
  async findOrCreateByUserId(userId: string): Promise<Wallet> {
    const existing = await prisma.wallet.findUnique({ where: { userId } });
    if (existing) return existing;

    return prisma.wallet.create({
      data: { userId, balance: 0 },
    });
  }

  /**
   * Find wallet by user ID.
   */
  async findByUserId(userId: string): Promise<Wallet | null> {
    return prisma.wallet.findUnique({ where: { userId } });
  }

  /**
   * Credit wallet balance using optimistic locking.
   *
   * The version check ensures that concurrent updates don't corrupt the balance.
   * If version doesn't match, the update affects 0 rows → we throw ConflictError.
   *
   * @param userId - User whose wallet to credit
   * @param amount - Amount to add (must be positive)
   * @param type - Transaction type for the ledger
   * @param referenceId - ID of the related entity (sale, payout, etc.)
   * @param referenceType - Type of the related entity
   * @param description - Human-readable description
   * @param tx - Optional Prisma transaction client
   */
  async creditBalance(
    userId: string,
    amount: Decimal,
    type: TransactionType,
    referenceId: string,
    referenceType: string,
    description: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{ wallet: Wallet; transaction: WalletTransaction }> {
    const client = tx || prisma;

    const wallet = await client.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      throw new Error(`Wallet not found for user ${userId}`);
    }

    const balanceBefore = wallet.balance;
    const balanceAfter = new Decimal(balanceBefore).plus(amount);

    // Optimistic lock: update only if version matches
    const updatedWallet = await client.wallet.updateMany({
      where: { userId, version: wallet.version },
      data: {
        balance: balanceAfter,
        version: { increment: 1 },
      },
    });

    if (updatedWallet.count === 0) {
      throw new Error('Concurrent wallet modification detected — retry');
    }

    // Record in the immutable ledger
    const transaction = await client.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type,
        amount,
        balanceBefore,
        balanceAfter,
        referenceId,
        referenceType,
        description,
      },
    });

    const finalWallet = await client.wallet.findUnique({ where: { userId } });

    return { wallet: finalWallet!, transaction };
  }

  /**
   * Debit wallet balance using optimistic locking.
   * Also checks for sufficient balance before deducting.
   */
  async debitBalance(
    userId: string,
    amount: Decimal,
    type: TransactionType,
    referenceId: string,
    referenceType: string,
    description: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{ wallet: Wallet; transaction: WalletTransaction }> {
    const client = tx || prisma;

    const wallet = await client.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      throw new Error(`Wallet not found for user ${userId}`);
    }

    const balanceBefore = wallet.balance;
    const balanceAfter = new Decimal(balanceBefore).minus(amount);

    if (balanceAfter.lessThan(0)) {
      throw new Error('Insufficient balance');
    }

    // Optimistic lock
    const updatedWallet = await client.wallet.updateMany({
      where: { userId, version: wallet.version },
      data: {
        balance: balanceAfter,
        version: { increment: 1 },
      },
    });

    if (updatedWallet.count === 0) {
      throw new Error('Concurrent wallet modification detected — retry');
    }

    const transaction = await client.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type,
        amount: new Decimal(amount).negated(), // Negative for debits
        balanceBefore,
        balanceAfter,
        referenceId,
        referenceType,
        description,
      },
    });

    const finalWallet = await client.wallet.findUnique({ where: { userId } });

    return { wallet: finalWallet!, transaction };
  }

  /**
   * Get wallet transaction history with pagination.
   */
  async getTransactions(params: {
    walletId: string;
    type?: TransactionType;
    skip?: number;
    take?: number;
  }): Promise<{ transactions: WalletTransaction[]; total: number }> {
    const where: Prisma.WalletTransactionWhereInput = {
      walletId: params.walletId,
    };
    if (params.type) where.type = params.type;

    const [transactions, total] = await Promise.all([
      prisma.walletTransaction.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.walletTransaction.count({ where }),
    ]);

    return { transactions, total };
  }
}

export const walletRepository = new WalletRepository();
