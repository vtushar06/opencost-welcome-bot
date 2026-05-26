import { describe, it, expect, vi } from 'vitest';
import pino from 'pino';
import {
  handleMemberJoined,
  type MemberJoinedDeps,
  type SlackClientLike,
} from '../src/handlers/memberJoined.js';

const silentLogger = pino({ level: 'silent' });

interface MockClientOptions {
  channelName?: string | undefined;
  channelOk?: boolean;
  userOk?: boolean;
  isBot?: boolean;
  deleted?: boolean;
  displayName?: string;
  realName?: string;
  postOk?: boolean;
  postTs?: string;
}

const buildMockClient = (opts: MockClientOptions = {}) => {
  const postMessage = vi.fn(async () => ({
    ok: opts.postOk ?? true,
    ts: opts.postTs ?? '1700000000.000100',
  }));
  const usersInfo = vi.fn(async () => ({
    ok: opts.userOk ?? true,
    user: {
      id: 'U_NEW',
      is_bot: opts.isBot ?? false,
      deleted: opts.deleted ?? false,
      real_name: opts.realName ?? 'Ada Lovelace',
      profile: { display_name: opts.displayName ?? 'ada' },
    },
  }));
  const conversationsInfo = vi.fn(async () => ({
    ok: opts.channelOk ?? true,
    channel:
      opts.channelName === undefined
        ? { id: 'C123', name: 'opencost' }
        : { id: 'C123', name: opts.channelName },
  }));
  const client: SlackClientLike = {
    users: { info: usersInfo },
    conversations: { info: conversationsInfo },
    chat: { postMessage },
  };
  return { client, postMessage, usersInfo, conversationsInfo };
};

const deps = (
  client: SlackClientLike,
  overrides: Partial<MemberJoinedDeps['config']> = {},
): MemberJoinedDeps => ({
  client,
  logger: silentLogger,
  config: { welcomeChannels: ['opencost'], dryRun: false, ...overrides },
});

const event = { user: 'U_NEW', channel: 'C123' };

describe('handleMemberJoined', () => {
  it('sends a welcome DM to the joiner when everything matches', async () => {
    const { client, postMessage } = buildMockClient();
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({
      status: 'sent',
      channelName: 'opencost',
      ts: '1700000000.000100',
    });
    expect(postMessage).toHaveBeenCalledTimes(1);
    const args = postMessage.mock.calls[0]?.[0];
    expect(args?.channel).toBe('U_NEW');
    expect(args?.text).toContain('Welcome to OpenCost, ada');
    expect(Array.isArray(args?.blocks)).toBe(true);
  });

  it('skips when the channel name is not in the allow-list', async () => {
    const { client, postMessage } = buildMockClient({ channelName: 'random-channel' });
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'channel-not-allowed' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('matches channel names case-insensitively', async () => {
    const { client, postMessage } = buildMockClient({ channelName: 'OpenCost' });
    const result = await handleMemberJoined(event, deps(client));
    expect(result.status).toBe('sent');
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('skips when the joining user is a bot', async () => {
    const { client, postMessage } = buildMockClient({ isBot: true });
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'user-is-bot' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('skips when the joining user has been deleted', async () => {
    const { client, postMessage } = buildMockClient({ deleted: true });
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'user-deleted' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('skips when users.info fails', async () => {
    const { client, postMessage } = buildMockClient({ userOk: false });
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'user-lookup-failed' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('skips when conversations.info fails', async () => {
    const { client, postMessage } = buildMockClient({ channelOk: false });
    const result = await handleMemberJoined(event, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'channel-lookup-failed' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('logs but does not post when DRY_RUN is enabled', async () => {
    const { client, postMessage } = buildMockClient();
    const result = await handleMemberJoined(event, deps(client, { dryRun: true }));
    expect(result).toEqual({ status: 'dry-run', channelName: 'opencost' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('rejects an event missing the user field', async () => {
    const { client, postMessage } = buildMockClient();
    const result = await handleMemberJoined({ user: '', channel: 'C123' }, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'missing-fields' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('rejects an event missing the channel field', async () => {
    const { client, postMessage } = buildMockClient();
    const result = await handleMemberJoined({ user: 'U_NEW', channel: '' }, deps(client));
    expect(result).toEqual({ status: 'skipped', reason: 'missing-fields' });
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('uses the real name when the display name is empty', async () => {
    const { client, postMessage } = buildMockClient({ displayName: '', realName: 'Grace Hopper' });
    await handleMemberJoined(event, deps(client));
    const args = postMessage.mock.calls[0]?.[0];
    expect(args?.text).toContain('Welcome to OpenCost, Grace Hopper');
  });
});
