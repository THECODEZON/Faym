import dotenv from 'dotenv';
import path from 'path';

// Load .env file before anything else
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

/**
 * Centralized application configuration.
 * All environment variables are validated and typed here.
 * Fails fast on missing required config in production.
 */
export const config = {
  /** Current environment */
  env: process.env.NODE_ENV || 'development',

  /** Whether running in production */
  isProduction: process.env.NODE_ENV === 'production',

  /** Whether running in test */
  isTest: process.env.NODE_ENV === 'test',

  /** Server port */
  port: parseInt(process.env.PORT || '3000', 10),

  /** API prefix for all routes */
  apiPrefix: process.env.API_PREFIX || '/api/v1',

  /** Database connection URL */
  databaseUrl: process.env.DATABASE_URL || '',

  /** JWT configuration */
  jwt: {
    secret: process.env.JWT_SECRET || 'default-dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  /** Cron schedules */
  cron: {
    advancePayout: process.env.ADVANCE_PAYOUT_CRON || '0 * * * *',
    retryFailed: process.env.RETRY_FAILED_CRON || '*/30 * * * *',
    reconciliation: process.env.RECONCILIATION_CRON || '0 0 * * *',
  },

  /** Rate limiting */
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },

  /** Logging */
  logging: {
    level: process.env.LOG_LEVEL || 'debug',
    file: process.env.LOG_FILE || 'logs/app.log',
  },
} as const;

/**
 * Validate required configuration.
 * Called at startup to fail fast on misconfiguration.
 */
export function validateConfig(): void {
  const errors: string[] = [];

  if (!config.databaseUrl) {
    errors.push('DATABASE_URL is required');
  }

  if (config.isProduction) {
    if (config.jwt.secret === 'default-dev-secret-change-me') {
      errors.push('JWT_SECRET must be set in production');
    }
    if (config.jwt.secret.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters in production');
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Configuration validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`,
    );
  }
}
