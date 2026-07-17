import { Request, Response } from 'express';
import { advancePayoutService } from '../services/advancePayout.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Advance Payout Controller — handles advance payout batch processing.
 */
export class AdvancePayoutController {
  /**
   * POST /advance/run — Trigger batch advance payout (admin only)
   */
  runBatch = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const result = await advancePayoutService.runBatchAdvancePayout();
    res.status(200).json(successResponse(result, 'Batch advance payout completed'));
  });
}

export const advancePayoutController = new AdvancePayoutController();
