import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../utils/errors';

/**
 * Creates Express middleware that validates request data against a Zod schema.
 *
 * Validates body, query, and params independently. If any fail,
 * throws a ValidationError with field-level details.
 *
 * @param schema - Object with optional body/query/params Zod schemas
 *
 * @example
 * router.post('/sales', validate({ body: createSaleSchema }), controller.create);
 */
export const validate = (schema: { body?: ZodSchema; query?: ZodSchema; params?: ZodSchema }) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: Record<string, string[]> = {};

    if (schema.body) {
      const result = schema.body.safeParse(req.body);
      if (!result.success) {
        mergeZodErrors(result.error, errors, 'body');
      } else {
        req.body = result.data;
      }
    }

    if (schema.query) {
      const result = schema.query.safeParse(req.query);
      if (!result.success) {
        mergeZodErrors(result.error, errors, 'query');
      } else {
        (req as Request).query = result.data;
      }
    }

    if (schema.params) {
      const result = schema.params.safeParse(req.params);
      if (!result.success) {
        mergeZodErrors(result.error, errors, 'params');
      } else {
        req.params = result.data;
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', errors);
    }

    next();
  };
};

/**
 * Merges Zod error issues into a flat errors object.
 * Groups messages by field path.
 */
function mergeZodErrors(
  zodError: ZodError,
  target: Record<string, string[]>,
  prefix: string,
): void {
  for (const issue of zodError.issues) {
    const path = issue.path.length > 0 ? `${prefix}.${issue.path.join('.')}` : prefix;
    if (!target[path]) {
      target[path] = [];
    }
    target[path].push(issue.message);
  }
}
