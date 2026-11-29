import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { initQueue } from './services/queue.service';

const app = createApp();
export default app;

// Vercel invokes the exported Express handler. Only conventional hosting owns a listener.
if (!process.env.VERCEL) {
  initQueue();
  const server = app.listen(env.PORT, () => {
    logger.info('api_server_started', { port: env.PORT, env: env.NODE_ENV });
  });
  const shutdown = (signal: string) => {
    logger.info('shutdown_initiated', { signal });
    server.close(async () => { await prisma.$disconnect(); process.exit(0); });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
