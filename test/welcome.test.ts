import { describe, it, expect } from 'vitest';
import {
  WELCOME_LINKS,
  buildWelcomeBlocks,
  buildWelcomeFallbackText,
  type WelcomeUser,
} from '../src/welcome.js';

const user = (overrides: Partial<WelcomeUser> = {}): WelcomeUser => ({
  id: 'U123',
  realName: 'Ada Lovelace',
  displayName: 'ada',
  ...overrides,
});

describe('buildWelcomeBlocks', () => {
  it('greets the user by their display name when present', () => {
    const [header] = buildWelcomeBlocks(user());
    expect(header).toMatchObject({
      type: 'header',
      text: { type: 'plain_text', text: 'Welcome to OpenCost, ada!' },
    });
  });

  it('falls back to the real name when there is no display name', () => {
    const [header] = buildWelcomeBlocks(user({ displayName: undefined }));
    expect(header).toMatchObject({
      text: { text: 'Welcome to OpenCost, Ada Lovelace!' },
    });
  });

  it('falls back to a generic greeting when neither name is set', () => {
    const [header] = buildWelcomeBlocks({ id: 'U999' });
    expect(header).toMatchObject({ text: { text: 'Welcome to OpenCost, there!' } });
  });

  it('treats whitespace-only names as missing', () => {
    const [header] = buildWelcomeBlocks(user({ displayName: '   ', realName: '\t' }));
    expect(header).toMatchObject({ text: { text: 'Welcome to OpenCost, there!' } });
  });

  it('emits exactly five blocks in the documented order', () => {
    const blocks = buildWelcomeBlocks(user());
    expect(blocks.map((block) => block.type)).toEqual([
      'header',
      'section',
      'section',
      'actions',
      'context',
    ]);
  });

  it('includes every curated link in the bulleted section', () => {
    const blocks = buildWelcomeBlocks(user());
    const linkSection = blocks[2];
    expect(linkSection?.type).toBe('section');
    const text = linkSection && 'text' in linkSection ? linkSection.text.text : '';
    for (const url of Object.values(WELCOME_LINKS)) {
      expect(text).toContain(url);
    }
  });

  it('renders two action buttons pointing at the headline links', () => {
    const blocks = buildWelcomeBlocks(user());
    const actions = blocks.find((block) => block.type === 'actions');
    expect(actions).toBeDefined();
    if (!actions || actions.type !== 'actions') throw new Error('unreachable');
    const buttons = actions.elements.filter((el) => el.type === 'button');
    expect(buttons).toHaveLength(2);
    const urls = buttons.map((btn) => ('url' in btn ? btn.url : undefined));
    expect(urls).toContain(WELCOME_LINKS.goodFirstIssues);
    expect(urls).toContain(WELCOME_LINKS.contributing);
  });

  it('produces a JSON-serializable payload (no functions or cycles)', () => {
    const blocks = buildWelcomeBlocks(user());
    expect(() => JSON.stringify(blocks)).not.toThrow();
  });
});

describe('buildWelcomeFallbackText', () => {
  it('produces a single-line plain-text summary', () => {
    const text = buildWelcomeFallbackText(user());
    expect(text).toContain('Welcome to OpenCost, ada');
    expect(text).not.toContain('\n');
  });

  it('uses the same name-resolution rules as the block builder', () => {
    expect(buildWelcomeFallbackText({ id: 'U1' })).toContain('there');
  });
});
