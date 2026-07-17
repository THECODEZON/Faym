import { Router } from 'express';
import { advancePayoutController } from '../controllers/advancePayout.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

/**
 * @swagger
 * /advance/run:
 *   post:
 *     tags: [Advance Payouts]
 *     summary: Trigger batch advance payout processing (Admin only)
 *     description: Processes 10% advance payout for all pending sales that haven't received an advance yet. Idempotent — safe to call multiple times.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Batch processing result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     processed:
 *                       type: integer
 *                     skipped:
 *                       type: integer
 *                     failed:
 *                       type: integer
 *                     errors:
 *                       type: array
 *                       items:
 *                         type: string
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden — Admin only
 */
router.post('/run', authenticate, authorize('ADMIN'), advancePayoutController.runBatch);

export { router as advanceRoutes };
