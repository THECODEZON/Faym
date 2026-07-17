import winston from 'winston';
import path from 'path';
import { config } from './index';

const { combine, timestamp, printf, colorize, errors } = winston.format;

/**
 * Custom log format for console output.
 * Format: [TIMESTAMP] LEVEL: message {metadata}
 */
const consoleFormat = printf(({ level, message, timestamp: ts, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  const msg = stack || message;
  return `[${ts}] ${level}: ${msg}${metaStr}`;
});

/**
 * Custom log format for file output (JSON for log aggregation).
 */
const fileFormat = combine(
  timestamp({ format: 'ISO' }),
  errors({ stack: true }),
  winston.format.json(),
);

/**
 * Application logger using Winston.
 *
 * Features:
 * - Console output with colors (dev) or JSON (prod)
 * - File output in JSON format for log aggregation
 * - Error stack traces are captured automatically
 * - Supports structured metadata via second arg
 *
 * @example
 * logger.info('User created', { userId: '123' });
 * logger.error('Payment failed', { error, orderId });
 */
export const logger = winston.createLogger({
  level: config.logging.level,
  defaultMeta: { service: 'payout-system' },
  transports: [
    // Console transport — colorized in dev, JSON in prod
    new winston.transports.Console({
      format: config.isProduction
        ? combine(timestamp(), errors({ stack: true }), winston.format.json())
        : combine(
            colorize(),
            timestamp({ format: 'HH:mm:ss' }),
            errors({ stack: true }),
            consoleFormat,
          ),
    }),
  ],
});

// Add file transports in non-test environments
if (!config.isTest) {
  const logDir = path.dirname(config.logging.file);

  logger.add(
    new winston.transports.File({
      filename: config.logging.file,
      format: fileFormat,
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
    }),
  );

  logger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: fileFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  );
}
