/* eslint-disable @typescript-eslint/no-namespace */
import { UserRole } from '@prisma/client';

/**
 * JWT payload shape — embedded in token and decoded by auth middleware.
 */
export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

/**
 * Extend Express Request to include authenticated user data.
 */
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
