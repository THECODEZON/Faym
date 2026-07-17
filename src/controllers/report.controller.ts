import { Request, Response } from 'express';
import { reportService } from '../services/report.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Report Controller — handles admin report requests.
 */
export class ReportController {
  /**
   * GET /reports — Get payout report (admin only)
   */
  getReport = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const report = await reportService.getPayoutReport();
    res.status(200).json(successResponse(report));
  });
}

export const reportController = new ReportController();
