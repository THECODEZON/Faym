import { Router } from 'express';
import { saleController } from '../controllers/sale.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createSaleSchema,
  saleIdParamsSchema,
  listSalesQuerySchema,
} from '../validators/sale.validator';

const router = Router();

/**
 * @swagger
 * /sales:
 *   post:
 *     tags: [Sales]
 *     summary: Create a new sale
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [brandId, amount, commission]
 *             properties:
 *               brandId:
 *                 type: string
 *                 format: uuid
 *               amount:
 *                 type: number
 *                 example: 1000.00
 *               commission:
 *                 type: number
 *                 example: 150.00
 *               description:
 *                 type: string
 *                 example: Q1 Campaign Sale
 *               externalRef:
 *                 type: string
 *                 example: EXT-001
 *     responses:
 *       201:
 *         description: Sale created
 *       400:
 *         description: Invalid input
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/',
  authenticate,
  authorize('USER'),
  validate({ body: createSaleSchema }),
  saleController.create,
);

/**
 * @swagger
 * /sales:
 *   get:
 *     tags: [Sales]
 *     summary: List sales (user sees own, admin sees all)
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
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, APPROVED, REJECTED]
 *       - in: query
 *         name: brandId
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: List of sales
 */
router.get('/', authenticate, validate({ query: listSalesQuerySchema }), saleController.list);

/**
 * @swagger
 * /sales/{id}:
 *   get:
 *     tags: [Sales]
 *     summary: Get a specific sale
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
 *         description: Sale details
 *       404:
 *         description: Sale not found
 */
router.get('/:id', authenticate, validate({ params: saleIdParamsSchema }), saleController.getById);

export { router as saleRoutes };
