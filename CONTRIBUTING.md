# Contributing to opencost-welcome-bot

Thanks for taking the time to consider a contribution. The bot is intentionally
tiny, so the bar for changes is high: prefer fixing one obvious thing well over
adding a feature that grows the surface area. If in doubt, open an issue first.

## Before you write code

1. Search the [issue tracker](../../issues) for an existing report. If there
   is none, open one describing the problem or proposal.
2. For non-trivial changes, wait for a maintainer to acknowledge the issue
   before you start. We do not want anyone burning a weekend on a feature we
   are not going to merge.
3. Keep changes focused. One bug fix or one feature per pull request.

## Development setup

```sh
git clone https://github.com/<owner>/opencost-welcome-bot.git
cd opencost-welcome-bot
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run dev` runs the bot with `tsx watch`. You will need a Slack workspace
and a dev Slack app for end-to-end testing — please point at a free test
workspace, not the OpenCost CNCF Slack.

## What to verify before opening a PR

Run the same checks CI runs:

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

CI also builds the Docker image; please do the same locally if your change
touches `Dockerfile`, `.dockerignore`, or `docker-compose.yml`:

```sh
docker build -t opencost-welcome-bot:dev .
```

## Commit style

- Conventional Commits prefix: `feat:`, `fix:`, `chore:`, `test:`, `docs:`,
  `ci:`, `refactor:`, `style:`.
- Imperative subject under ~72 characters.
- Wrap the body at ~72 columns. Explain _why_ if it is not obvious from the
  diff.
- Small, focused commits. If you find yourself writing a long body, that is
  often a sign the commit wants to be two.

## Sign-off (DCO)

This project uses the [Developer Certificate of Origin](https://developercertificate.org/),
matching OpenCost's policy. Every commit must carry a `Signed-off-by` trailer
with your real name and email. The shortest way is:

```sh
git commit -s -m "feat: short summary"
```

If you forget, you can fix the most recent commit with:

```sh
git commit --amend -s --no-edit
```

For a chain of unsigned commits, use `git rebase --signoff <base>`.

## Pull requests

- Target the `main` branch.
- Fill in the PR template (a `## Summary` and a `## Test plan` are usually
  enough — if you are fixing a bug, describe how to reproduce it).
- Make sure all CI checks pass.
- Be ready to iterate. Maintainer review may ask for changes; that is the
  expected path, not a rejection.

## Code style

- TypeScript strict mode is non-negotiable (`tsconfig.json`).
- Functions should do one thing and be testable without spinning up Bolt.
- Prefer named exports.
- Comments explain _why_, not _what_. The diff already tells me what.
- No `any` unless you justify it in a comment.

## Reporting security issues

Please do not file public issues for security problems. See
[`SECURITY.md`](SECURITY.md) when it lands, or for now email the maintainer
listed in `package.json`.

## Code of conduct

By participating, you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md),
which follows the CNCF Community Code of Conduct.

## License

By contributing, you agree that your contributions will be licensed under the
[Apache License 2.0](LICENSE), the same license as the rest of the project.
