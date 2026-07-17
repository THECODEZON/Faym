import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { successResponse } from '../utils/response';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Auth Controller — handles registration and login requests.
 */
export class AuthController {
  /**
   * POST /auth/register
   */
  register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await authService.register(req.body);
    res.status(201).json(successResponse(result, 'User registered successfully'));
  });

  /**
   * POST /auth/login
   */
  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await authService.login(req.body);
    res.status(200).json(successResponse(result, 'Login successful'));
  });
}

export const authController = new AuthController();
