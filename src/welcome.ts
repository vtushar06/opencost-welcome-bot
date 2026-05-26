import type { KnownBlock } from '@slack/types';

/** Minimal subset of the Slack user object the welcome builder needs. */
export interface WelcomeUser {
  id: string;
  realName?: string | undefined;
  displayName?: string | undefined;
}

/** Curated onboarding links shown to every new member. */
export const WELCOME_LINKS = {
  goodFirstIssues:
    'https://github.com/opencost/opencost/issues?q=is%3Aopen+is%3Aissue+label%3A%22good+first+issue%22',
  contributing: 'https://github.com/opencost/opencost/blob/develop/CONTRIBUTING.md',
  community: 'https://www.opencost.io/community',
  docs: 'https://www.opencost.io/docs/',
} as const;

/**
 * Choose the most human-friendly name to greet the new member with. Slack
 * exposes both a real_name and a display_name; we prefer the display name when
 * it is set (it is what the user chose to be called), then fall back to the
 * real name, then to "there" as a graceful default.
 */
const pickGreetingName = (user: WelcomeUser): string => {
  const candidates = [user.displayName, user.realName]
    .map((value) => value?.trim())
    .filter((value): value is string => typeof value === 'string' && value.length > 0);
  return candidates[0] ?? 'there';
};

/**
 * Build the Block Kit payload for the welcome DM. The blocks are deliberately
 * compact: one header, one intro, one bulleted section of links, one action
 * row with two buttons, and a small contextual footer. Plain function with no
 * side effects so it is trivial to snapshot and inspect in tests.
 */
export const buildWelcomeBlocks = (user: WelcomeUser): KnownBlock[] => {
  const name = pickGreetingName(user);

  const intro =
    `Welcome to the OpenCost community! :wave: OpenCost is a CNCF project for ` +
    `real-time Kubernetes cost monitoring, and the community is friendly, ` +
    `pragmatic, and happy to help. Here are a few links to get you started.`;

  const linkList =
    `• *Find a first task* — <${WELCOME_LINKS.goodFirstIssues}|good first issues>\n` +
    `• *Open a contribution* — <${WELCOME_LINKS.contributing}|CONTRIBUTING.md>\n` +
    `• *Join the community call* — <${WELCOME_LINKS.community}|community page & calendar>\n` +
    `• *Read the docs* — <${WELCOME_LINKS.docs}|opencost.io/docs>`;

  return [
    {
      type: 'header',
      text: { type: 'plain_text', text: `Welcome to OpenCost, ${name}!`, emoji: true },
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: intro },
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: linkList },
    },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: { type: 'plain_text', text: 'Good first issues', emoji: true },
          url: WELCOME_LINKS.goodFirstIssues,
          action_id: 'open_good_first_issues',
          style: 'primary',
        },
        {
          type: 'button',
          text: { type: 'plain_text', text: 'How to contribute', emoji: true },
          url: WELCOME_LINKS.contributing,
          action_id: 'open_contributing',
        },
      ],
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: 'You can also reply here with questions — a maintainer will see it.',
        },
      ],
    },
  ];
};

/**
 * Short plain-text summary shown in notifications and as the `text` field of
 * the Slack message. Slack uses this when the recipient's client cannot render
 * Block Kit (mobile previews, screen readers, push notifications).
 */
export const buildWelcomeFallbackText = (user: WelcomeUser): string =>
  `Welcome to OpenCost, ${pickGreetingName(user)}! Here are some links to get you started.`;
