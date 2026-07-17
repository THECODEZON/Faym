import { Router } from 'express';
import { walletController } from '../controllers/wallet.controller';
import { authenticate } from '../middleware/auth';
const router = Router();

/**
 * @swagger
 * /wallet:
 *   get:
 *     tags: [Wallet]
 *     summary: Get current wallet balance
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wallet balance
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
 *                     id:
 *                       type: string
 *                     userId:
 *                       type: string
 *                     balance:
 *                       type: number
 *                       example: 150.00
 */
router.get('/', authenticate, walletController.getBalance);

/**
 * @swagger
 * /transactions:
 *   get:
 *     tags: [Wallet]
 *     summary: Get wallet transaction history
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [ADVANCE_CREDIT, FINAL_PAYOUT, NEGATIVE_ADJUSTMENT, WITHDRAWAL, WITHDRAWAL_REVERSAL, FAILED_RECOVERY]
 *     responses:
 *       200:
 *         description: Transaction history
 */

/**
 * @swagger
 * /withdraw:
 *   post:
 *     tags: [Withdrawals]
 *     summary: Request a withdrawal
 *     description: Only one withdrawal allowed every 24 hours. Amount must not exceed wallet balance.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 100.00
 *     responses:
 *       201:
 *         description: Withdrawal requested
 *       400:
 *         description: Insufficient balance
 *       429:
 *         description: 24-hour cooldown active
 */

/**
 * @swagger
 * /withdraw/{id}/retry:
 *   post:
 *     tags: [Withdrawals]
 *     summary: Retry a failed withdrawal
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Withdrawal retry initiated
 *       400:
 *         description: Withdrawal cannot be retried
 *       404:
 *         description: Withdrawal not found
 */

export { router as walletRoutes };
