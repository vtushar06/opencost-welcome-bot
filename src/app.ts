import { App } from '@slack/bolt';
import type { Logger } from 'pino';
import type { Config } from './config.js';
import { handleMemberJoined, type SlackClientLike } from './handlers/memberJoined.js';

export interface BuildAppOptions {
  config: Config;
  logger: Logger;
}

/**
 * Build a Bolt app configured for Socket Mode and register the
 * `member_joined_channel` listener. Returns the app so the entry point can
 * start/stop it and observe its lifecycle.
 */
export const buildApp = (opts: BuildAppOptions): App => {
  const { config, logger } = opts;

  const app = new App({
    token: config.slackBotToken,
    appToken: config.slackAppToken,
    socketMode: true,
    // Bolt's logger uses its own LogLevel enum; we route Bolt's emissions
    // through pino so all logs share one schema.
    logger: {
      debug: (...msgs) => logger.debug({ source: 'bolt' }, msgs.join(' ')),
      info: (...msgs) => logger.info({ source: 'bolt' }, msgs.join(' ')),
      warn: (...msgs) => logger.warn({ source: 'bolt' }, msgs.join(' ')),
      error: (...msgs) => logger.error({ source: 'bolt' }, msgs.join(' ')),
      setLevel: () => undefined,
      getLevel: () => 'info' as never,
      setName: () => undefined,
    },
  });

  app.event('member_joined_channel', async ({ event, client }) => {
    try {
      const result = await handleMemberJoined(
        { user: event.user, channel: event.channel, channel_type: event.channel_type },
        {
          client: client as unknown as SlackClientLike,
          config: { welcomeChannels: config.welcomeChannels, dryRun: config.dryRun },
          logger,
        },
      );
      logger.debug({ result }, 'handleMemberJoined completed');
    } catch (err) {
      // Swallow handler errors so one bad event does not crash Bolt's worker.
      // Pino will scrub any token shape via the redact config.
      logger.error({ err }, 'handleMemberJoined threw');
    }
  });

  app.error(async (err) => {
    logger.error({ err }, 'Bolt error handler');
  });

  return app;
};
