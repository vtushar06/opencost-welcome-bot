import { describe, it, expect } from 'vitest';
import { loadConfig } from '../src/config.js';

const baseEnv = (): NodeJS.ProcessEnv => ({
  SLACK_BOT_TOKEN: 'xoxb-test-bot',
  SLACK_APP_TOKEN: 'xapp-test-app',
});

describe('loadConfig', () => {
  it('parses a valid environment with defaults', () => {
    const cfg = loadConfig(baseEnv());
    expect(cfg.slackBotToken).toBe('xoxb-test-bot');
    expect(cfg.slackAppToken).toBe('xapp-test-app');
    expect(cfg.welcomeChannels).toEqual(['opencost']);
    expect(cfg.dryRun).toBe(false);
    expect(cfg.logLevel).toBe('info');
    expect(cfg.port).toBe(3000);
  });

  it('throws when SLACK_BOT_TOKEN is missing', () => {
    const env = baseEnv();
    delete env.SLACK_BOT_TOKEN;
    expect(() => loadConfig(env)).toThrow(/SLACK_BOT_TOKEN/);
  });

  it('throws when SLACK_BOT_TOKEN has the wrong prefix', () => {
    expect(() => loadConfig({ ...baseEnv(), SLACK_BOT_TOKEN: 'xoxp-user-token' })).toThrow(
      /must start with "xoxb-"/,
    );
  });

  it('throws when SLACK_APP_TOKEN has the wrong prefix', () => {
    expect(() => loadConfig({ ...baseEnv(), SLACK_APP_TOKEN: 'xoxb-not-app' })).toThrow(
      /must start with "xapp-"/,
    );
  });

  it('parses comma-separated WELCOME_CHANNELS and strips leading hashes and whitespace', () => {
    const cfg = loadConfig({
      ...baseEnv(),
      WELCOME_CHANNELS: '#opencost, opencost-dev , #OpenCost-Newcomers',
    });
    expect(cfg.welcomeChannels).toEqual(['opencost', 'opencost-dev', 'opencost-newcomers']);
  });

  it('falls back to the default channel list when WELCOME_CHANNELS is empty', () => {
    const cfg = loadConfig({ ...baseEnv(), WELCOME_CHANNELS: '   ' });
    expect(cfg.welcomeChannels).toEqual(['opencost']);
  });

  it.each([
    ['true', true],
    ['1', true],
    ['YES', true],
    ['false', false],
    ['0', false],
    ['off', false],
  ])('parses DRY_RUN=%s as %s', (raw, expected) => {
    const cfg = loadConfig({ ...baseEnv(), DRY_RUN: raw });
    expect(cfg.dryRun).toBe(expected);
  });

  it('throws on a nonsense DRY_RUN value', () => {
    expect(() => loadConfig({ ...baseEnv(), DRY_RUN: 'maybe' })).toThrow(/boolean/);
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => loadConfig({ ...baseEnv(), LOG_LEVEL: 'verbose' })).toThrow(/logLevel/);
  });

  it('rejects a non-integer PORT', () => {
    expect(() => loadConfig({ ...baseEnv(), PORT: '3.14' })).toThrow(/integer/);
  });

  it('rejects a PORT outside the valid range', () => {
    expect(() => loadConfig({ ...baseEnv(), PORT: '0' })).toThrow(/port/);
    expect(() => loadConfig({ ...baseEnv(), PORT: '70000' })).toThrow(/port/);
  });
});
