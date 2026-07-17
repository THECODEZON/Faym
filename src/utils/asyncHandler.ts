import { Request, Response, NextFunction } from 'express';

/**
 * Wraps an async route handler to automatically catch rejected promises
 * and forward them to Express error handling middleware.
 *
 * Without this, unhandled rejections in async handlers would crash the process.
 *
 * @example
 * router.get('/users', asyncHandler(async (req, res) => {
 *   const users = await userService.findAll();
 *   res.json(users);
 * }));
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
