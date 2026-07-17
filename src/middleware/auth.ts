import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { JwtPayload } from '../types';
import { UserRole } from '@prisma/client';

/**
 * JWT Authentication middleware.
 *
 * Extracts and verifies the Bearer token from the Authorization header.
 * Attaches the decoded user payload to `req.user`.
 *
 * @throws UnauthorizedError if token is missing or invalid
 */
export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid Authorization header');
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Token has expired');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError('Invalid token');
    }
    throw new UnauthorizedError('Authentication failed');
  }
};

/**
 * Role-based authorization middleware factory.
 *
 * Must be used AFTER `authenticate` middleware.
 *
 * @param allowedRoles - Roles permitted to access the route
 *
 * @example
 * router.post('/reconciliation', authenticate, authorize('ADMIN'), controller.reconcile);
 */
export const authorize = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('Not authenticated');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError(`Role '${req.user.role}' is not authorized to access this resource`);
    }

    next();
  };
};

/**
 * Generates a JWT token for a user.
 */
export function generateToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  } as jwt.SignOptions);
}
