import { pino, type Logger } from 'pino';

/**
 * Property paths that must never appear in log output. Anything matched is
 * replaced with `[REDACTED]` by pino before the record is serialized.
 */
const REDACT_PATHS = [
  'token',
  'bot_token',
  'botToken',
  'app_token',
  'appToken',
  'access_token',
  'accessToken',
  'refresh_token',
  'refreshToken',
  'authorization',
  'Authorization',
  'headers.authorization',
  'headers.Authorization',
  'config.slackBotToken',
  'config.slackAppToken',
  // Slack token-looking strings that show up inside nested error contexts.
  '*.token',
  '*.bot_token',
  '*.app_token',
];

const createLogger = (level: string = process.env.LOG_LEVEL ?? 'info'): Logger =>
  pino({
    level,
    base: { service: 'opencost-welcome-bot' },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
      remove: false,
    },
    formatters: {
      level: (label) => ({ level: label }),
    },
  });

/** Process-wide logger. Tests can pass their own logger to subsystems. */
export const logger: Logger = createLogger();

/** Build a logger for a specific subsystem. Useful in tests and modules. */
export const childLogger = (bindings: Record<string, unknown>): Logger => logger.child(bindings);

/** Exposed for tests that need to construct an isolated logger. */
export const buildLogger = createLogger;
