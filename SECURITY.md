# Security Policy

## Supported versions

The bot is pre-1.0. Only the latest commit on `main` is supported. Tags are
informational; if a vulnerability is found in an older tag, the fix lands on
`main` and the user is expected to redeploy.

## Reporting a vulnerability

Please **do not** file public GitHub issues for vulnerabilities.

Instead, email the maintainer at the address listed in
[`package.json`](package.json) with:

- A description of the issue.
- Steps to reproduce, ideally with a minimal proof of concept.
- The commit hash or container tag you observed it on.
- Your name and any preferred attribution.

You can expect an acknowledgement within five working days and a triage
result within ten. If the report is confirmed, we will agree on a coordinated
disclosure timeline before any public discussion.

## Scope

In scope:

- The bot's source code in this repository.
- The Docker image published from this repository.
- The default GitHub Actions workflows.

Out of scope:

- Vulnerabilities in upstream dependencies that are already published and
  have a CVE — please report those upstream. Dependabot will pick up the fix
  here automatically.
- Vulnerabilities in the user's Slack workspace configuration (the bot only
  uses the four least-privilege scopes declared in the manifest:
  `chat:write`, `im:write`, `users:read`, `channels:read`).
- Issues that require an attacker to already control the host running the
  bot.

## Hardening already in place

- Tokens are never logged: pino's `redact` configuration blanks any property
  whose path matches a known token field.
- The runtime image is `gcr.io/distroless/nodejs20-debian12:nonroot` — no
  shell, no package manager, non-root by default.
- The `docker-compose.yml` runs the container `read_only`, drops all Linux
  capabilities, and sets `no-new-privileges`.
- CI uses pinned action versions and `persist-credentials: false`.
- Dependabot watches npm, GitHub Actions, and the base Docker image.
