import { Router } from 'express';
import { reconciliationController } from '../controllers/reconciliation.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { reconcileSchema } from '../validators/reconciliation.validator';

const router = Router();

/**
 * @swagger
 * /reconciliation:
 *   post:
 *     tags: [Reconciliation]
 *     summary: Reconcile a sale — approve or reject (Admin only)
 *     description: |
 *       **APPROVED**: Final payout = commission - advance already paid. Remaining credited to wallet.
 *       **REJECTED**: Advance already paid becomes negative adjustment (clawback from wallet).
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [saleId, status]
 *             properties:
 *               saleId:
 *                 type: string
 *                 format: uuid
 *               status:
 *                 type: string
 *                 enum: [APPROVED, REJECTED]
 *               notes:
 *                 type: string
 *                 example: Verified with merchant
 *     responses:
 *       200:
 *         description: Sale reconciled successfully
 *       400:
 *         description: Sale is not in PENDING status
 *       404:
 *         description: Sale not found
 *       409:
 *         description: Sale already reconciled
 */
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate({ body: reconcileSchema }),
  reconciliationController.reconcile,
);

export { router as reconciliationRoutes };
