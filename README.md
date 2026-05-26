# opencost-welcome-bot

A small, self-hostable Slack bot that direct-messages new members of the
OpenCost community channel with a curated set of onboarding links: good first
issues, `CONTRIBUTING.md`, the community meeting calendar, and the docs.

> Status: experimental — built for review by the OpenCost community. The
> intent is to keep the bot tiny, boring, and obvious. It does one thing: when
> someone joins `#opencost`, it sends them a DM that says "welcome, here's
> where to start."

## How it works

```
new member joins #opencost
   → Slack pushes member_joined_channel over a Socket Mode WebSocket
   → bot filters (channel allow-list, skip bots/deleted users)
   → bot calls chat.postMessage(channel = user.id, blocks = welcome)
   → user receives a DM
```

No public URL, no webhook endpoint, no signature verification. The bot opens
an outbound WebSocket to Slack; Slack pushes events down it.

## Quick start (run in any Slack workspace)

### 1. Create the Slack app from the manifest

1. Go to <https://api.slack.com/apps> → **Create New App** → **From an app
   manifest** → choose your workspace.
2. Paste the YAML below and confirm.

```yaml
display_information:
  name: OpenCost Welcome Bot
  description: Sends new members of #opencost a friendly onboarding DM.
  background_color: '#1d1f21'
features:
  bot_user:
    display_name: OpenCost Welcome Bot
    always_online: true
oauth_config:
  scopes:
    bot:
      - chat:write
      - im:write
      - users:read
      - channels:read
settings:
  event_subscriptions:
    bot_events:
      - member_joined_channel
  interactivity:
    is_enabled: false
  org_deploy_enabled: false
  socket_mode_enabled: true
  token_rotation_enabled: false
```

### 2. Install the app to your workspace

In the app config page, click **Install to Workspace** and authorize. Copy the
**Bot User OAuth Token** (`xoxb-…`) from _OAuth & Permissions_.

### 3. Generate an app-level token

Go to **Basic Information** → **App-Level Tokens** → **Generate Token and
Scopes** → add the `connections:write` scope → create. Copy the `xapp-…`
token. This authorizes the Socket Mode WebSocket.

### 4. Invite the bot to the channel

In Slack: `/invite @opencost-welcome-bot` in `#opencost`.

### 5. Run the bot

Pick whichever fits your environment.

#### Docker (recommended)

```sh
docker run -d --name opencost-welcome-bot \
  --restart unless-stopped \
  -e SLACK_BOT_TOKEN=xoxb-... \
  -e SLACK_APP_TOKEN=xapp-... \
  -e WELCOME_CHANNELS=opencost \
  -p 127.0.0.1:3000:3000 \
  ghcr.io/<owner>/opencost-welcome-bot:latest
```

#### Docker Compose

```sh
cp .env.example .env
# edit .env to add real tokens
docker compose up -d
```

#### Plain Node

```sh
npm ci
npm run build
SLACK_BOT_TOKEN=xoxb-... \
SLACK_APP_TOKEN=xapp-... \
WELCOME_CHANNELS=opencost \
node dist/index.js
```

### 6. Verify

Have a teammate (or yourself from another account) join `#opencost` (or
whichever channel you set). You should receive a DM within a second or two.

For safe testing in a real workspace, set `DRY_RUN=true` first — the bot will
log the DM it would have sent instead of sending it.

## Configuration

All configuration is via environment variables. The schema is validated at
boot; bad config fails fast with a readable error.

| Variable           | Required | Default    | Notes                                                             |
| ------------------ | -------- | ---------- | ----------------------------------------------------------------- |
| `SLACK_BOT_TOKEN`  | yes      | —          | `xoxb-…` Bot User OAuth Token.                                    |
| `SLACK_APP_TOKEN`  | yes      | —          | `xapp-…` App-Level Token with `connections:write`.                |
| `WELCOME_CHANNELS` | no       | `opencost` | Comma-separated channel names (no leading `#`). Case-insensitive. |
| `DRY_RUN`          | no       | `false`    | If `true`, log the DM payload instead of sending it.              |
| `LOG_LEVEL`        | no       | `info`     | `fatal`, `error`, `warn`, `info`, `debug`, `trace`.               |
| `PORT`             | no       | `3000`     | Health server port (`/healthz`, `/readyz`).                       |

## Operational endpoints

The bot exposes a minimal HTTP server for orchestrators.

| Path       | Codes         | Notes                                                         |
| ---------- | ------------- | ------------------------------------------------------------- |
| `/healthz` | `200`         | Always 200 once the process has bound the port. Liveness.     |
| `/readyz`  | `200` / `503` | 200 only after Bolt's Socket Mode WebSocket is up. Readiness. |

Both return JSON: `{ "status": "ok" \| "ready" \| "not-ready" }`.

## What the welcome DM looks like

A small Block Kit message with:

- A header that greets the user by their display name (falling back to real
  name, then a generic "there").
- A short intro.
- A bulleted list of links:
  - Good first issues
  - `CONTRIBUTING.md`
  - The OpenCost community page (which surfaces the meeting calendar)
  - The docs
- Two action buttons mirroring the top two links.
- A small footer telling the user they can reply for help.

The exact payload is built in [`src/welcome.ts`](src/welcome.ts) and is
unit-tested.

## Decisions worth knowing

- **Why Socket Mode?** Self-hosting is trivial — no public URL, no ingress, no
  webhook signature verification. The bot opens an outbound WebSocket and
  Slack pushes events down it. The trade-off (one persistent connection per
  process) is acceptable for a single-purpose community bot.
- **Why DM instead of in-channel?** Channel noise is bad. A DM gives the new
  member a private, scannable inbox of links they can revisit later.
- **Why stateless?** Slack delivers `member_joined_channel` exactly once per
  join. A database for dedup would be extra moving parts for no benefit. If
  duplicate-welcome reports appear, an in-memory LRU is the upgrade.
- **Why no `users:read.email`, `im:history`, etc.?** Principle of least
  privilege. The bot needs `chat:write`, `im:write`, `users:read`, and
  `channels:read` — nothing else.
- **Why one Slack workspace?** Single-workspace install via manifest is enough
  for the OpenCost CNCF Slack. Multi-tenant OAuth is real engineering and
  unjustified until the bot is asked to serve more than one community.

## Development

Requirements: Node 18.18+ (Node 20+ recommended), npm 10+.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run dev` runs the bot with `tsx watch` for a fast inner loop. You will
still need real Slack tokens — point them at a free test workspace, not the
OpenCost CNCF Slack.

### Layout

```
src/
├── index.ts              entry point and lifecycle
├── app.ts                Bolt app construction + event wiring
├── config.ts             zod-validated environment loader
├── welcome.ts            Block Kit payload builder
├── handlers/
│   └── memberJoined.ts   member_joined_channel handler
├── health.ts             /healthz, /readyz server
└── logger.ts             pino with token redaction
test/                     vitest unit tests (one file per module)
```

### Running tests

```sh
npm test          # one-shot
npm run test:watch
```

Coverage spans config validation, the welcome builder, the
`member_joined_channel` handler (allow-list, bot/deleted-user filtering,
DRY_RUN, error paths), and the health server.

## Deploying

Anywhere that runs a long-lived container works: a $5 VPS, Fly.io, Cloud Run
(set the min instances to 1 so the WebSocket stays up), or a Kubernetes
`Deployment` with a single replica. The provided `docker-compose.yml` is the
shortest path.

For Kubernetes, point liveness at `/healthz` and readiness at `/readyz`, set
`replicas: 1` (Socket Mode is not designed for multiple concurrent
subscribers), and keep resource requests tiny — this process is bored most of
the time.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). The short version: open an issue
before a non-trivial change, keep commits small, sign off with `git commit
-s` to add the DCO trailer (OpenCost-style).

## License

[Apache License 2.0](LICENSE). Same as the OpenCost project itself, in case
this bot is ever adopted under the `opencost` org.
