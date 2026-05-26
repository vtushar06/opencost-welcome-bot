import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createHealthServer } from './health.js';
import { buildLogger } from './logger.js';

/**
 * Boot the service:
 *   1. Load and validate config (fail fast on bad env).
 *   2. Construct a pino logger at the configured level.
 *   3. Start the health HTTP server so probes get a response immediately.
 *   4. Start the Bolt app in Socket Mode.
 *   5. Mark /readyz as ready once Slack accepts the WebSocket.
 *   6. Install signal handlers for a graceful shutdown.
 *
 * Any failure during steps 1-4 exits the process with a non-zero code so the
 * container orchestrator can restart it.
 */
const main = async (): Promise<void> => {
  const config = loadConfig();
  const logger = buildLogger(config.logLevel);
  logger.info(
    {
      welcomeChannels: config.welcomeChannels,
      dryRun: config.dryRun,
      port: config.port,
      logLevel: config.logLevel,
    },
    'Starting opencost-welcome-bot',
  );

  const health = createHealthServer({ port: config.port, logger });
  await health.listen();

  const app = buildApp({ config, logger });

  let stopping = false;
  const shutdown = async (signal: string, exitCode: number): Promise<void> => {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'Shutdown requested');
    health.markUnready();
    const stopTimeout = setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(exitCode === 0 ? 1 : exitCode);
    }, 10_000);
    stopTimeout.unref();
    try {
      await app.stop();
      await health.close();
      logger.info('Shutdown complete');
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
      exitCode = exitCode === 0 ? 1 : exitCode;
    } finally {
      clearTimeout(stopTimeout);
      process.exit(exitCode);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
  process.on('SIGINT', () => void shutdown('SIGINT', 0));
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'uncaughtException');
    void shutdown('uncaughtException', 1);
  });
  process.on('unhandledRejection', (reason) => {
    logger.fatal({ reason }, 'unhandledRejection');
    void shutdown('unhandledRejection', 1);
  });

  await app.start();
  health.markReady();
  logger.info('opencost-welcome-bot is connected to Slack and ready');
};

main().catch((err: unknown) => {
  // Use raw stderr because the pino logger may not be initialized yet.
  // eslint-disable-next-line no-console
  console.error('Fatal startup error:', err);
  process.exit(1);
});
