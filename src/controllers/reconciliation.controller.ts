import { Request, Response } from 'express';
import { reconciliationService } from '../services/reconciliation.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Reconciliation Controller — handles admin reconciliation requests.
 */
export class ReconciliationController {
  /**
   * POST /reconciliation — Reconcile a sale (admin only)
   */
  reconcile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await reconciliationService.reconcileSale(req.user!.userId, req.body);
    res.status(200).json(successResponse(result, 'Sale reconciled successfully'));
  });
}

export const reconciliationController = new ReconciliationController();
