import { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '../utils/errors';
import { errorResponse } from '../utils/response';
import { logger } from '../config/logger';

/**
 * Global error handling middleware.
 *
 * Responsibilities:
 * 1. Log the error with appropriate severity
 * 2. Distinguish operational errors (expected) from programming bugs
 * 3. Send a standardized JSON error response
 * 4. Never leak internal details in production
 *
 * Must be registered LAST in the middleware chain.
 */
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  // Handle known operational errors
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error('Server error', { error: err.message, code: err.code, stack: err.stack });
    } else {
      logger.warn('Client error', { error: err.message, code: err.code });
    }

    const response = errorResponse(
      err.code,
      err.message,
      err instanceof ValidationError ? err.errors : undefined,
    );

    res.status(err.statusCode).json(response);
    return;
  }

  // Handle Prisma known errors
  if (err.constructor.name === 'PrismaClientKnownRequestError') {
    const prismaErr = err as Error & { code: string; meta?: Record<string, unknown> };

    if (prismaErr.code === 'P2002') {
      logger.warn('Unique constraint violation', { meta: prismaErr.meta });
      res.status(409).json(errorResponse('CONFLICT', 'A record with this value already exists'));
      return;
    }

    if (prismaErr.code === 'P2025') {
      logger.warn('Record not found', { meta: prismaErr.meta });
      res.status(404).json(errorResponse('NOT_FOUND', 'Record not found'));
      return;
    }
  }

  // Handle unexpected errors — never leak internals in production
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    name: err.constructor.name,
  });

  const isProduction = process.env.NODE_ENV === 'production';
  res
    .status(500)
    .json(
      errorResponse('INTERNAL_ERROR', isProduction ? 'An unexpected error occurred' : err.message),
    );
};
