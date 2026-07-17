import { Request, Response } from 'express';
import { saleService } from '../services/sale.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Sale Controller — handles sale CRUD requests.
 */
export class SaleController {
  /**
   * POST /sales — Create a new sale
   */
  create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const sale = await saleService.createSale(req.user!.userId, req.body);
    res.status(201).json(successResponse(sale, 'Sale created successfully'));
  });

  /**
   * GET /sales — List user's sales (or all for admin)
   */
  list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const isAdmin = req.user!.role === 'ADMIN';
    const result = isAdmin
      ? await saleService.listAllSales(req.query as any)
      : await saleService.listSales(req.user!.userId, req.query as any);

    res.status(200).json(successResponse(result.sales, undefined, result.meta));
  });

  /**
   * GET /sales/:id — Get a specific sale
   */
  getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const isAdmin = req.user!.role === 'ADMIN';
    const sale = await saleService.getSaleById(
      req.params.id as string,
      isAdmin ? undefined : req.user!.userId,
    );
    res.status(200).json(successResponse(sale));
  });
}

export const saleController = new SaleController();
