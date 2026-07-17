import { Request, Response } from 'express';
import { walletService } from '../services/wallet.service';
import { withdrawalService } from '../services/withdrawal.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Wallet Controller — handles wallet balance, transactions, and withdrawals.
 */
export class WalletController {
  /**
   * GET /wallet — Get current wallet balance
   */
  getBalance = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const wallet = await walletService.getWallet(req.user!.userId);
    res.status(200).json(successResponse(wallet));
  });

  /**
   * GET /transactions — Get transaction history
   */
  getTransactions = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await walletService.getTransactions(req.user!.userId, req.query as any);
    res.status(200).json(successResponse(result.transactions, undefined, result.meta));
  });

  /**
   * POST /withdraw — Request a withdrawal
   */
  withdraw = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await withdrawalService.requestWithdrawal(req.user!.userId, req.body.amount);
    res.status(201).json(successResponse(result, 'Withdrawal requested successfully'));
  });

  /**
   * POST /withdraw/:id/retry — Retry a failed withdrawal
   */
  retryWithdrawal = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await withdrawalService.retryWithdrawal(
      req.user!.userId,
      req.params.id as string,
    );
    res.status(200).json(successResponse(result, 'Withdrawal retry initiated'));
  });
}

export const walletController = new WalletController();
