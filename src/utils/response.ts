/**
 * Standard API response format.
 * Ensures all responses follow a consistent structure.
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

/**
 * Creates a successful API response.
 */
export function successResponse<T>(
  data: T,
  message?: string,
  meta?: ApiResponse['meta'],
): ApiResponse<T> {
  return {
    success: true,
    data,
    ...(message && { message }),
    ...(meta && { meta }),
  };
}

export function errorResponse(code: string, message: string, details?: unknown): ApiResponse {
  const error: { code: string; message: string; details?: unknown } = {
    code,
    message,
  };

  if (details !== undefined && details !== null) {
    error.details = details;
  }

  return {
    success: false,
    error,
  };
}

/**
 * Pagination helper — computes offset and meta from page/limit params.
 */
export function paginate(page: number, limit: number, total: number) {
  const totalPages = Math.ceil(total / limit);
  return {
    skip: (page - 1) * limit,
    take: limit,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}
