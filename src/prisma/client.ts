import { PrismaClient } from '@prisma/client';
import { config } from '../config';
import { logger } from '../config/logger';

/**
 * Singleton Prisma client instance.
 *
 * Design decisions:
 * - Single instance avoids connection pool exhaustion
 * - Query logging enabled in development for debugging
 * - Explicit disconnect on process exit to prevent connection leaks
 */
const prisma = new PrismaClient({
  log: config.isProduction
    ? [{ emit: 'event', level: 'error' }]
    : [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'warn' },
      ],
});

// Log Prisma events
prisma.$on('error' as never, (e: { message: string }) => {
  logger.error('Prisma error', { message: e.message });
});

if (!config.isProduction) {
  prisma.$on('query' as never, (e: { query: string; duration: number }) => {
    logger.debug('Prisma query', { query: e.query, duration: `${e.duration}ms` });
  });
}

/**
 * Gracefully disconnect Prisma on process shutdown.
 */
export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Prisma disconnected');
}

export default prisma;
