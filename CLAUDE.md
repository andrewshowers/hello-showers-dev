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
  `pnpm run test:built` (the built site on `vite preview`) uses that port + 1.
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

## Worker rollback

Use the [Workers dashboard procedure](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
A rollback sends all traffic to an older version and bypasses the GitHub
review screen. It leaves Git, Supabase and open browser tabs unchanged.

1. Pause merges and approvals. Check for in-flight deploys. In Workers &
   Pages → **hello-showers-dev** → Deployments, record the active version
   and traffic split. Stop on unexpected traffic or an unknown version.
2. Find the last healthy public Deploy run before the fault. Match its
   commit and **Current Version ID** in the deploy log to the dashboard.
   Use the Worker version ID, never the run ID or Git SHA. Check that the
   older client works with today's schema, bindings and settings. If
   the version is missing or incompatible, prepare a fix through review.
3. Stop for explicit owner approval of the site, current and target
   versions and reason. Recheck the active version and pending runs.
   Only then select **… → Rollback** beside the target and confirm.
4. Verify a new deployment with 100% on that version. Allow propagation.
   Load https://hello.showers.dev/ with a fresh query, check that the JS
   and CSS load with the right types, open a post and read the guestbook.
   Test an existing tab too. Reload if it requests missing chunks.
5. Record UTC time, approval, both IDs, commit and results. If checks
   fail, stop and reassess. Any further switch needs fresh approval.
   Revert or fix the fault in the workshop before the next normal deploy.

## Hosted migrations

Use a reviewed manual migration before merging code that needs it.
CI tests a local database. A Worker rollback cannot undo SQL.

1. Review the PR head, SQL, privileges, data changes and impact on the
   currently deployed client. Agree on a recovery plan and verify that
   affected data can be recovered. Test from a fresh local stack using
   an unused port block above, `pnpm run test:db` and `pnpm run db:stop`.
   Require passing checks at the reviewed head.
2. In a clean checkout of that commit, verify the project name and ref
   against the dashboard and `src/lib/supabase.ts`. Set PROJECT_REF to
   that exact ref. Treat the hosted target as production. Run from the
   repository root with the pinned CLI.

   ```sh
   git rev-parse HEAD
   git status --short
   shasum -a 256 supabase/migrations/*.sql
   pnpm exec supabase migration list --remote="${PROJECT_REF:?}"
   pnpm exec supabase db push --remote="${PROJECT_REF:?}" --skip-vault --dry-run
   ```

3. Require matching history through main and exactly one expected new
   file. Stop on drift, duplicate timestamps or extra changes. A dry run
   lists files without testing SQL. Never repair history automatically.
4. Get separate owner approval for the project, commit, filename, SQL
   digest and recovery plan. Repeat the checks immediately before applying.
   Stop if anything changed. With automatic confirmation off, run once
   `pnpm exec supabase db push --remote="${PROJECT_REF:?}" --skip-vault`.
   Confirm only the approved file. Avoid concurrent migrations.
5. Repeat the history and dry-run checks. Expect matching versions and
   nothing pending. Check the intended permissions and existing site
   behavior without writing production test data. Record the evidence.
   On failure, stop before merge, inspect actual state and seek approval
   for any corrective SQL or retry. Owner assignment is a separate write.
   Merge and deployment still need their own decisions.

If another migration tool recorded a different timestamp, verify identical
SQL first. Follow the [README](README.md#adding-a-post-or-project) to align
the filename, then repeat checks and review. Never replay the SQL.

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
following the hosted migration procedure above. The blog link back to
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
three.js near the index unless Save-Data is on. The CSS rack stays in place
until the first frame and "How the rack works" controls that same rack.
The closed phone index fits common screens, with the longer intro in About.
Keep scrolling available for short screens and enlarged text. The expanded
guide scrolls its controls separately to keep the rack visible.
Rack settings live in `rackOptions.ts` so the index doesn't import three.js.
