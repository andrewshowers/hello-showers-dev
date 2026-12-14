# CLAUDE.md

Andrew's personal site (hello.showers.dev), built in small, tagged milestones
as a worked example for beginners learning to build with React, Supabase,
Cloudflare and AI tools. Write code and comments a beginner can follow.

## Running it

- Node 24 (`.nvmrc`). In Claude Code's shell nvm's Node 22 comes first on
  `PATH`; prepend `~/.nvm/versions/node/v24.24.0/bin` (the `cf` CLI needs
  Node >= 22.23).
- `npm run dev` (http://localhost:5173), `npm run typecheck`, `npm run lint`,
  `npm run build`.
- Deploys: GitHub Actions (`.github/workflows/deploy.yml`) on every push to
  `main`, with `npx cf deploy`. Cloudflare config is `cloudflare.config.ts`
  (the Cloudflare Vite plugin no longer reads `wrangler.jsonc`).

## Rules

- **A push to `main` publishes the site.** Commit locally as you like; ask
  Andrew before every push, saying what would go live.
- Commits: real-name identity (global git config), `TZ=UTC` (`.envrc` and
  `.claude/settings.json` set it). No AI attribution lines.
- Pre-commit hooks (gitleaks, a private denylist, image metadata stripping)
  must pass. Never use `--no-verify`.
- **Content rule:** keep it broad. No employer or team name, no location or
  time zone (no live local clock), nothing about home security, no
  travel timing. Homelab details stay high level, as on the blog.
- Secrets never go in the repo or the chat. The Supabase publishable key is
  public by design; the secret key is never used here.

## Milestones

Tags: `01-scaffold`, `02-pages`, `03-domain` (custom domain and the
redesign), `04-guestbook` (GitHub and email sign-in; email goes through
Resend SMTP, configured in the Supabase dashboard), `05-rls` (pgTAP tests
in `supabase/tests`, run by `npm run test:db` locally and in CI before
deploy). `06-likes-comments` (items/likes/comments tables; post windows at
`/writing/<id>`; sign-in shared via `session.ts` and `SignIn.tsx`). Next: 7
polish. A new post or project needs a migration inserting its `items` row.
Apply migrations to the live database before deploying code that uses them,
then rename the file to the version Supabase records. The blog link back to
post windows is undecided: don't touch the blog repo without asking. Migrations must build a fresh
database (the tests start from nothing), so guard anything that only exists
in the hosted project.

The domain is attached in the Cloudflare dashboard (the Worker's Domains
tab), not in `cloudflare.config.ts`: the CI token can't change domains.
workers.dev and preview URLs are off.

The redesign is one page, `src/home`: the
ASCII rack (`RackScene.tsx`, a three.js scene drawn by a custom shader) with
a window per section at `/<section>` and per item at `/<section>/<item>`.
Content stays in `src/content`. Tailwind v4 (`src/index.css`), Motion,
JetBrains Mono. Respect reduced motion, keep it keyboard accessible, and
keep the plain index working with effects off and on phones. Phones load
three.js only when the visitor opens "How the rack works" (`RackGuide.tsx`);
rack settings live in `rackOptions.ts` so the index doesn't import three.js.
