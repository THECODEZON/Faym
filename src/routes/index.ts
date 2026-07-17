import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { saleRoutes } from './sale.routes';
import { advanceRoutes } from './advance.routes';
import { reconciliationRoutes } from './reconciliation.routes';
import { walletRoutes } from './wallet.routes';
import { reportRoutes } from './report.routes';
import { walletController } from '../controllers/wallet.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  withdrawSchema,
  withdrawIdParamsSchema,
  transactionsQuerySchema,
} from '../validators/wallet.validator';

/**
 * API Router — aggregates all route modules under the API prefix.
 *
 * Route structure:
 *   /api/v1/auth/*           — Authentication (public)
 *   /api/v1/sales/*          — Sales management
 *   /api/v1/advance/*        — Advance payout processing (admin)
 *   /api/v1/reconciliation/* — Sale reconciliation (admin)
 *   /api/v1/wallet           — Wallet balance
 *   /api/v1/withdraw         — Withdrawal operations
 *   /api/v1/transactions     — Transaction history
 *   /api/v1/reports          — Reports (admin)
 */
const router = Router();

router.use('/auth', authRoutes);
router.use('/sales', saleRoutes);
router.use('/advance', advanceRoutes);
router.use('/reconciliation', reconciliationRoutes);
router.use('/wallet', walletRoutes);
router.use('/reports', reportRoutes);

// Transaction history route
router.get(
  '/transactions',
  authenticate,
  validate({ query: transactionsQuerySchema }),
  walletController.getTransactions,
);

// Withdrawal routes
router.post(
  '/withdraw',
  authenticate,
  validate({ body: withdrawSchema }),
  walletController.withdraw,
);

router.post(
  '/withdraw/:id/retry',
  authenticate,
  validate({ params: withdrawIdParamsSchema }),
  walletController.retryWithdrawal,
);

export { router as apiRouter };
