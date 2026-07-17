import { Router } from 'express';
import { reportController } from '../controllers/report.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

/**
 * @swagger
 * /reports:
 *   get:
 *     tags: [Reports]
 *     summary: Get payout reports (Admin only)
 *     description: Aggregate statistics on sales, advance payouts, and withdrawals.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payout report
 *       403:
 *         description: Forbidden — Admin only
 */
router.get('/', authenticate, authorize('ADMIN'), reportController.getReport);

export { router as reportRoutes };
