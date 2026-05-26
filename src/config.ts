import { z } from 'zod';

/**
 * Schema for validated runtime configuration. Every field has a defined default
 * or is explicitly required so we fail fast at boot rather than 30 minutes in.
 */
const ConfigSchema = z.object({
  slackBotToken: z
    .string()
    .min(1, 'SLACK_BOT_TOKEN is required')
    .startsWith('xoxb-', 'SLACK_BOT_TOKEN must start with "xoxb-"'),
  slackAppToken: z
    .string()
    .min(1, 'SLACK_APP_TOKEN is required')
    .startsWith('xapp-', 'SLACK_APP_TOKEN must start with "xapp-"'),
  welcomeChannels: z
    .array(z.string().min(1))
    .min(1, 'WELCOME_CHANNELS must contain at least one channel name'),
  dryRun: z.boolean(),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']),
  port: z.number().int().min(1).max(65535),
});

export type Config = z.infer<typeof ConfigSchema>;

const parseBoolean = (raw: string | undefined, fallback: boolean): boolean => {
  if (raw === undefined || raw === '') return fallback;
  const normalized = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  throw new Error(`Cannot parse boolean from "${raw}"`);
};

const parseChannels = (raw: string | undefined): string[] => {
  const source = raw && raw.trim().length > 0 ? raw : 'opencost';
  return source
    .split(',')
    .map((name) => name.trim().replace(/^#/, '').toLowerCase())
    .filter((name) => name.length > 0);
};

const parsePort = (raw: string | undefined, fallback: number): number => {
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    throw new Error(`PORT must be an integer, got "${raw}"`);
  }
  return value;
};

/**
 * Read, normalize, and validate configuration from a record of environment
 * variables (defaults to `process.env`). Throws a clear, aggregated error on
 * invalid input so the bot refuses to start with bad config.
 */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => {
  const candidate = {
    slackBotToken: env.SLACK_BOT_TOKEN ?? '',
    slackAppToken: env.SLACK_APP_TOKEN ?? '',
    welcomeChannels: parseChannels(env.WELCOME_CHANNELS),
    dryRun: parseBoolean(env.DRY_RUN, false),
    logLevel: (env.LOG_LEVEL ?? 'info').trim().toLowerCase(),
    port: parsePort(env.PORT, 3000),
  };

  const result = ConfigSchema.safeParse(candidate);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${issues}`);
  }
  return result.data;
};
