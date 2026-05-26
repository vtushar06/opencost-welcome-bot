import type { Logger } from 'pino';
import type { Config } from '../config.js';
import { buildWelcomeBlocks, buildWelcomeFallbackText, type WelcomeUser } from '../welcome.js';

/**
 * Subset of the Slack `member_joined_channel` event payload we depend on.
 * Declared narrowly so the handler stays decoupled from Bolt's event types
 * and remains trivial to drive from unit tests.
 */
export interface MemberJoinedEvent {
  user: string;
  channel: string;
  channel_type?: string;
}

/**
 * Subset of the Slack Web client we depend on. The real `@slack/web-api`
 * WebClient satisfies this shape, and so does a hand-rolled test double.
 */
export interface SlackClientLike {
  users: {
    info: (args: { user: string }) => Promise<{
      ok: boolean;
      user?: {
        id: string;
        is_bot?: boolean;
        deleted?: boolean;
        real_name?: string;
        profile?: { display_name?: string; real_name?: string };
      };
    }>;
  };
  conversations: {
    info: (args: { channel: string }) => Promise<{
      ok: boolean;
      channel?: { id: string; name?: string; is_archived?: boolean };
    }>;
  };
  chat: {
    postMessage: (args: {
      channel: string;
      text: string;
      blocks?: unknown;
    }) => Promise<{ ok: boolean; ts?: string }>;
  };
}

export interface MemberJoinedDeps {
  client: SlackClientLike;
  config: Pick<Config, 'welcomeChannels' | 'dryRun'>;
  logger: Logger;
}

/**
 * Outcome of handling a single event. Returned for tests and structured logs.
 */
export type HandleResult =
  | { status: 'sent'; channelName: string; ts: string | undefined }
  | { status: 'dry-run'; channelName: string }
  | {
      status: 'skipped';
      reason:
        | 'channel-not-allowed'
        | 'channel-lookup-failed'
        | 'user-is-bot'
        | 'user-deleted'
        | 'user-lookup-failed'
        | 'missing-fields';
    };

const lookupChannelName = async (
  client: SlackClientLike,
  channelId: string,
): Promise<string | null> => {
  const response = await client.conversations.info({ channel: channelId });
  if (!response.ok || !response.channel?.name) return null;
  return response.channel.name.toLowerCase();
};

const lookupUser = async (
  client: SlackClientLike,
  userId: string,
): Promise<WelcomeUser | { isBot: true } | { isDeleted: true } | null> => {
  const response = await client.users.info({ user: userId });
  if (!response.ok || !response.user) return null;
  const user = response.user;
  if (user.is_bot === true) return { isBot: true };
  if (user.deleted === true) return { isDeleted: true };
  return {
    id: user.id,
    realName: user.real_name ?? user.profile?.real_name,
    displayName: user.profile?.display_name,
  };
};

/**
 * Handle one `member_joined_channel` event end-to-end.
 *
 * Decision flow:
 *   1. Reject if either field is missing.
 *   2. Resolve the channel name; reject if lookup fails or name not allow-listed.
 *   3. Resolve the user; reject if they are a bot, deleted, or lookup fails.
 *   4. Build the welcome payload.
 *   5. Send a DM (channel = user.id) or, when DRY_RUN, log the payload instead.
 */
export const handleMemberJoined = async (
  event: MemberJoinedEvent,
  deps: MemberJoinedDeps,
): Promise<HandleResult> => {
  const { client, config, logger } = deps;
  const log = logger.child({ user: event.user, channel: event.channel });

  if (!event.user || !event.channel) {
    log.warn('Missing user or channel on member_joined_channel event');
    return { status: 'skipped', reason: 'missing-fields' };
  }

  const channelName = await lookupChannelName(client, event.channel);
  if (channelName === null) {
    log.warn('conversations.info did not return a channel name');
    return { status: 'skipped', reason: 'channel-lookup-failed' };
  }

  if (!config.welcomeChannels.includes(channelName)) {
    log.debug({ channelName }, 'Channel not in WELCOME_CHANNELS allow-list');
    return { status: 'skipped', reason: 'channel-not-allowed' };
  }

  const resolved = await lookupUser(client, event.user);
  if (resolved === null) {
    log.warn('users.info did not return a user');
    return { status: 'skipped', reason: 'user-lookup-failed' };
  }
  if ('isBot' in resolved) {
    log.debug('Joining user is a bot; skipping welcome');
    return { status: 'skipped', reason: 'user-is-bot' };
  }
  if ('isDeleted' in resolved) {
    log.debug('Joining user is deleted; skipping welcome');
    return { status: 'skipped', reason: 'user-deleted' };
  }

  const blocks = buildWelcomeBlocks(resolved);
  const text = buildWelcomeFallbackText(resolved);

  if (config.dryRun) {
    log.info({ channelName, blocks, text }, 'DRY_RUN: would DM new member');
    return { status: 'dry-run', channelName };
  }

  const response = await client.chat.postMessage({
    channel: resolved.id,
    text,
    blocks,
  });
  log.info({ channelName, ts: response.ts }, 'Sent welcome DM');
  return { status: 'sent', channelName, ts: response.ts };
};
