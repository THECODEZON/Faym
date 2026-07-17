import { TransactionType } from '@prisma/client';
import { walletRepository } from '../repositories/wallet.repository';
import { NotFoundError } from '../utils/errors';
import { paginate } from '../utils/response';
import { TransactionsQuery } from '../validators/wallet.validator';

/**
 * Wallet Service — manages wallet balance and transaction history.
 *
 * The wallet balance is a materialized view of the ledger.
 * All mutations go through the repository which handles optimistic locking.
 */
export class WalletService {
  /**
   * Get wallet balance for a user.
   */
  async getWallet(userId: string) {
    const wallet = await walletRepository.findOrCreateByUserId(userId);
    return {
      id: wallet.id,
      userId: wallet.userId,
      balance: wallet.balance,
      updatedAt: wallet.updatedAt,
    };
  }

  /**
   * Get transaction history for a user's wallet.
   */
  async getTransactions(userId: string, query: TransactionsQuery) {
    const wallet = await walletRepository.findByUserId(userId);
    if (!wallet) {
      throw new NotFoundError('Wallet not found');
    }

    const { skip, take } = paginate(query.page, query.limit, 0);

    const { transactions, total } = await walletRepository.getTransactions({
      walletId: wallet.id,
      type: query.type as TransactionType | undefined,
      skip,
      take,
    });

    const meta = paginate(query.page, query.limit, total).meta;

    return { transactions, meta };
  }
}

export const walletService = new WalletService();
