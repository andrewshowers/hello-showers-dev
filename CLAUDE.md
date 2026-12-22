# CLAUDE.md

Andrew's personal site (hello.showers.dev), built in small, tagged milestones
as a worked example for beginners learning to build with React, Supabase,
Cloudflare and AI tools. Write code and comments a beginner can follow.

## Running it

- Node 24 (`.nvmrc`). In Claude Code's shell nvm's Node 22 comes first on
  `PATH`; prepend `~/.nvm/versions/node/v24.24.0/bin` (the `cf` CLI needs
  Node >= 22.23).
- Use pnpm (version in `package.json`'s `packageManager`). Never use npm or
  npx. Install with `pnpm install --frozen-lockfile`; run a package's
  command with `pnpm exec` and a one-off tool with `pnpm dlx`. Install
  scripts and the 3-day minimum release age are set in `pnpm-workspace.yaml`.
- `pnpm run dev` (http://localhost:5173), `pnpm run typecheck`,
  `pnpm run lint`, `pnpm run build`.
- Deploys: GitHub Actions (`.github/workflows/deploy.yml`) after approval on
  public `main`, with `pnpm exec cf deploy`. Cloudflare config is `cloudflare.config.ts`
  (the Cloudflare Vite plugin no longer reads `wrangler.jsonc`).

### Running tests in parallel checkouts

- Keep the assigned `AGENT_PORT_BASE` exported for the whole run, including
  `pnpm run db:stop`. If assigning ports yourself, give each checkout a different
  block of 100 free ports and set the base to its first port.
- `pnpm run test:browser` uses `PORT`, then `AGENT_PORT_BASE`, then 5198.
  If `PORT` is already set, keep it at the base or unset it.
- `pnpm run test:db`, `pnpm run db:stop` and local data exports use
  `scripts/local-db.sh`. It sets `SUPABASE_PROJECT_ID` to
  `hello-showers-dev-<base>` and the Supabase port variables to offsets
  20–29 from the base (`SUPABASE_DB_PORT` is base + 22). With no base,
  the CLI uses its usual settings from `supabase/config.jsonc`
  (project `hello-showers-dev`, database port 54322).
- For other local commands use the same wrapper, for example
  `pnpm exec bash scripts/local-db.sh migration up --local`.
  A direct `pnpm exec supabase` command doesn't read `AGENT_PORT_BASE`.

## Production approval

Merging publishes the code immediately. The public Deploy workflow runs
checks, then waits for the production reviewer. Leave private Deploy off.
Only the owner or an assistant acting on the owner's explicit go for this
site, commit and run may approve. Never infer consent from merge permission.
Ask again for a changed SHA or another attempt. Bot workers never approve.

Verify the public Deploy run is waiting after successful checks, its head
matches current main and the reviewed change, and production is pending.
Set RUN_ID to that run and REASON to a short public explanation.

```sh
repo=andrewshowers/hello-showers-dev
gh run view "$RUN_ID" -R "$repo" --json headSha,status,jobs
gh api "repos/$repo/commits/main" --jq .sha
run_api="repos/$repo/actions/runs/$RUN_ID"
gh api "$run_api/pending_deployments"
gh api -X POST "$run_api/pending_deployments" -F 'environment_ids[]=31794927433' \
  -f state=approved -f comment="$REASON"
gh api "$run_api/approvals"
gh run watch "$RUN_ID" -R "$repo" --exit-status
```

Check the live site after deployment. Stop if any verification fails.

## Rules

- **Work happens in the private workshop repo**
  (`andrewshowers/hello-showers-dev-workshop`). Merging to its `main`
  publishes: a workflow pushes `main` and tags to the public repo, which
  deploys the site. Never push to or open PRs on the public repo.
- Commits: real-name identity (global git config), `TZ=UTC` (`.envrc` and
  `.claude/settings.json` set it). No AI attribution lines.
- Pre-commit hooks (gitleaks, a private denylist, image metadata stripping)
  must pass. Never use `--no-verify`.
- **Content rule:** keep it broad. No employer or team name, no location or
  time zone (no live local clock), nothing about home security, no
  travel timing. Homelab details stay high level, as on the blog.
- Secrets never go in the repo or the chat. The Supabase publishable key is
  public by design; the secret key is never used here.

## Pull requests

- Open a pull request for every change; Andrew reviews and merges (rebase
  merge only). Never push to `main` and never merge: `main` is protected,
  and a pre-push hook refuses it too.
- Branch names: `issue-<n>-<slug>` for an issue, otherwise a short
  descriptive name.
- The description, in this order. Leave out a section with nothing in it;
  don't write "N/A".
  - First line: **TL;DR:** one or two sentences.
  - **What changed**: short bullets.
  - **Screenshots**, for anything visible. Put the PNGs alone on an orphan
    branch, `pr-assets/<name>` (`<name>` is `issue-<n>` for an issue), push
    it, and embed them with
    `https://github.com/<owner>/<repo>/blob/pr-assets/<name>/<file>.png?raw=true`.
    Keep that link form: a workflow deletes the branch when the PR closes.
    Take them with `pnpm dlx playwright@1.66.0 screenshot` against a local
    server; don't add Playwright to the project.
  - **How I tested it**: commands run and what they showed.
  - **Decisions and open questions**: what was chosen without asking, and
    what to look at closely.
  - **Before merging**: only what Andrew must do by hand first.
  - Last line `Closes #<n>` when the PR finishes an issue.
- If stuck, push what there is and open a draft PR saying where it stopped.
- Workshop specifics: merging publishes, so a change that needs a database
  migration says so under **Before merging** (migrations go to the live
  database first; see Milestones). Keep the content rule in PR text too:
  everything merged becomes public.

## Milestones

Tags: `01-scaffold`, `02-pages`, `03-domain` (custom domain and the
redesign), `04-guestbook` (GitHub and email sign-in; email goes through
Resend SMTP, configured in the Supabase dashboard), `05-rls` (pgTAP tests
in `supabase/tests`, run by `pnpm run test:db` locally and in CI before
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
