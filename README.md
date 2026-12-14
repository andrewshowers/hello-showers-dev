# hello.showers.dev

This is my personal site, and also a worked example for anyone learning to
build real projects with modern web tools and AI. I'm building it in small
milestones, each one tagged, so you can check out any step and see exactly
how it grew (mistakes and all).

It lives at **https://hello.showers.dev**. Click a unit in the rack.

## Why it exists

I enjoy helping people learn computer science, and the question I hear most is
some version of "okay, but how do I actually build something?" Tutorials stop
right before the parts that get messy: deploying, domains, sign-in, and
keeping strangers out of your database. This repo is my answer: a real site,
built in the open, one step at a time.

I build with AI tools (Claude Code, mostly), and I'm not hiding that. The
point is to use them well: understand what they write, check it, and still
make the decisions yourself.

## The stack

| Part | Tool | What it does |
| --- | --- | --- |
| Frontend | [React](https://react.dev) + [Vite](https://vite.dev) + [TypeScript](https://www.typescriptlang.org) | The pages you see, and the tooling that builds them |
| Styling | [Tailwind CSS](https://tailwindcss.com) + [Motion](https://motion.dev) | Classes for the look; animation for the windows |
| 3D | [three.js](https://threejs.org) | The server rack on the home page, drawn as ASCII by a custom shader |
| Backend | [Supabase](https://supabase.com) | Postgres and sign-in for the guestbook, likes and comments |
| Hosting | [Cloudflare Workers](https://developers.cloudflare.com/workers/) | Serves the site worldwide; redeploys on every push to GitHub |

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 (the version is in `.nvmrc`; with
[nvm](https://github.com/nvm-sh/nvm), run `nvm use`).

```sh
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a local server that reloads as you edit |
| `npm run build` | Type-checks and builds the site for deployment |
| `npm run lint` | Checks the code for common mistakes |
| `npm run deploy` | Deploys to Cloudflare from your computer (normally GitHub does this) |
| `npm run test:db` | Tests the database rules in a throwaway copy of the database (needs [Docker](https://docs.docker.com/get-docker/)) |
| `npm run db:stop` | Stops that throwaway database when you're done |

## How it gets online

I never deploy by hand. Every push to `main` runs
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which installs
the packages, refuses to go any further if there are type or lint errors or
the database tests fail, and then runs `npx cf deploy`. That builds the site and uploads it to Cloudflare
as a Worker named `hello-showers-dev`.

How the Worker runs is set in [`cloudflare.config.ts`](cloudflare.config.ts).
The one setting worth knowing: unknown paths like `/projects/homelab` get
`index.html`, so React can show the right window instead of Cloudflare
answering with a 404.

The workflow needs two things in the GitHub repo, under Settings → Secrets
and variables → Actions:

- a secret, `CLOUDFLARE_API_TOKEN`: a token that can deploy this Worker and
  nothing else
- a variable, `CLOUDFLARE_ACCOUNT_ID`: your Cloudflare account ID (not a
  secret)

### The custom domain

A new Worker lives at `https://<name>.<your-account>.workers.dev`, which works
but isn't much of an address. To use your own, the domain has to be on
Cloudflare first (its DNS managed there). Then, in the Cloudflare dashboard:

1. Workers & Pages → your Worker → the **Domains** tab.
2. **Add Domain**, type the subdomain (here `hello`, on `showers.dev`),
   enabled for **Production**, then **Add domain**.

Cloudflare creates the DNS record and the HTTPS certificate for you, usually
within a minute or two. Don't add a DNS record by hand first: if one already
exists for that name, adding the domain fails.

You might wonder why the domain isn't in `cloudflare.config.ts` with
everything else. That's on purpose. The deploy token can only deploy the
Worker (least privilege, as it should be), so it would fail if the config
asked it to change domains. A deploy that doesn't mention domains leaves the
attached one alone.

One gotcha: if you look up the domain before it exists, your computer
remembers the "doesn't exist" answer for a while. If the site loads on your
phone but not your laptop, that's why. Give it half an hour or flush your DNS
cache.

## The guestbook (and keeping strangers honest)

The guestbook is the first part of the site that strangers can write to,
which is exactly where things get interesting. Visitors sign in through
[Supabase](https://supabase.com), with GitHub or with their email, then leave
one message they can edit or delete later.

Email sign-in has no passwords. Supabase emails a 6-digit code and a link,
and either one signs you in. Supabase's built-in email is only meant for
testing, so the real emails go out through [Resend](https://resend.com) from
`noreply@hello.showers.dev`. Setting that up was all dashboard work, no code:
add the domain in Resend, put its DNS records in Cloudflare (Resend can add
them for you through Cloudflare, no copying by hand), make a send-only API
key, and paste it into Supabase's SMTP settings. The key lives in Supabase,
never in this repo. If you sign in by email with the same address as your
GitHub account, Supabase treats you as the same person, so you still get one
entry.

The browser talks to the database directly, using the keys in
[`src/lib/supabase.ts`](src/lib/supabase.ts). Those keys are public on
purpose (every visitor gets them), so they can't be what keeps the data safe.
That job belongs to **Row Level Security**: rules inside the database that
check every single read and write. Anyone can read entries; a signed-in
visitor can only add, change, or delete their own; nobody can post as
someone else or backdate an entry.

- [`supabase/migrations/`](supabase/migrations/): the SQL that builds the
  table and its rules, oldest first. Each file is commented.
- [`supabase/tests/`](supabase/tests/): tests that pretend to be different
  visitors and try to break the rules.

The page only decides which buttons to show. If it showed the wrong ones,
the database would still say no. That's the whole idea.

### Testing the rules

Rules you can't see are rules you can quietly break. A policy with a typo
doesn't throw an error; it just lets the wrong person edit the wrong row, and
everything looks fine until it isn't. So the rules have tests, and the tests
run before every deploy.

The tests use [pgTAP](https://pgtap.org), a testing library for Postgres.
Each test is one line of SQL that passes or fails, like "A cannot post as B"
or "a message over 280 characters is refused". `npm run test:db` uses the
Supabase CLI to start a throwaway Postgres in Docker, builds it from the
files in `supabase/migrations/`, and runs everything in `supabase/tests/`.
GitHub Actions does the same thing before deploying, and a failing test stops
the deploy. The tests never connect to the real database, so there are no
secrets involved.

Two things this caught or proved while I set it up:

- **The migrations couldn't build a fresh database.** One of them changed a
  function that only exists in the hosted project, so it failed everywhere
  else. If I'd ever had to rebuild the project from this repo, that's when I
  would have found out. It now checks the function is there first.
- **The tests can fail.** I loosened one rule on purpose (anyone can edit any
  entry) and the "A could not edit or delete B's entry" test went red. A test
  that never fails isn't telling you anything.

Supabase's own security checks (Advisors in the dashboard) are worth a look
too. The only thing they flag here is "leaked password protection", which is
a paid-plan feature and only matters if you offer passwords. This site
doesn't.

## Likes and comments

Projects and posts can be liked, and posts can be commented on. The posts
themselves stay on the blog, which is static and runs no JavaScript, and I
wanted to keep it that way. So each post gets a window here instead, at
`/writing/<post>`, with a link to read it, a like button, and comments.

It's the same idea as the guestbook, with a few new rules worth reading in
[the migration](supabase/migrations/20261214205701_likes_and_comments.sql):

- **You can only like things that exist.** An `items` table lists every
  project and post, and likes and comments must point at one of them. A new
  post needs a row there too (a one-line migration; `src/content/posts.ts`
  says how).
- **One like each, and who liked what stays private.** The database refuses
  a second like from the same person. You can see your own likes (so the
  button knows to say "Liked"), but nobody else's. Everyone sees the totals
  through a small function, `like_counts()`, that runs with extra rights so
  it can count rows you can't see, and returns item IDs and counts. Supabase's
  security checks flag that function, and that's fine: it's on purpose, and
  the warning says as much ("if that is not intentional").
- **Comments go on posts only.** That's a rule in the database, not just a
  missing button on the project windows.
- **Comments show up straight away.** Like the guestbook, there's no approval
  queue. If something nasty shows up, I delete it in the dashboard.

Before each deploy, 42 [pgTAP tests](supabase/tests/) check the database
rules for the guestbook, likes and comments. A [separate check](scripts/check-items.mjs)
compares the IDs and kinds of posts and projects with the local database.
Neither check opens a browser. I still try signing in from a project and a
post to make sure I land back in the right window.

### Adding a post or project

1. Add the entry to [posts.ts](src/content/posts.ts) or
   [projects.ts](src/content/projects.ts). Pick an ID you can keep. It's part
   of the URL and connects the item to its likes and comments.
2. Run `npx supabase migration new add_item`. In the new SQL file, insert
   the matching row. For a post with the ID `my-post`, write
   `insert into public.items (id, kind) values ('writing/my-post', 'post');`.
   For a project, use `'projects/my-project'` and `'project'`.
3. If the local database is running, apply the migration with
   `npx supabase migration up --local`. Run `npm run test:db`. Starting a
   fresh database applies the migrations automatically.
4. Apply the migration to the hosted database before pushing the site.
   The deploy workflow runs tests on a separate database and leaves the
   hosted one alone.

   The simplest way is `npx supabase db push`. Run `npx supabase link`
   once first (it asks for the database password). `db push` applies any
   migrations the hosted database hasn't run yet and records each one under
   its file's version, so the history and the files stay in step.

   I've been applying them through a migration tool instead (Claude's
   Supabase connection). That also records the migration, but under its own
   version number, the time it ran. If that number differs from the file's,
   rename the file to match (for example `20261214205236_…` became
   `20261214205701_…`), or Supabase will think the file is a different
   migration that hasn't run yet.

   Don't paste a migration into the dashboard's SQL Editor. That runs the
   SQL but records nothing in the migration history, and no rename fixes
   that: Supabase will still think the migration hasn't run.

## Milestones

Each finished milestone has a git tag, so you can see the code as it was then
(for example `git checkout 01-scaffold`).

1. **Scaffold** (`01-scaffold`): a Vite + React + TypeScript starter, set up to deploy on Cloudflare
2. **Pages** (`02-pages`): pages and routing, real content
3. **Custom domain** (`03-domain`): the site at hello.showers.dev, deployed by GitHub Actions
4. **Guestbook** (`04-guestbook`): Supabase sign-in (GitHub or email) and the guestbook
5. **Row Level Security** (`05-rls`): who can read and write what, tested on every deploy
6. **Likes and comments** (`06-likes-comments`): likes on projects and posts, comments on posts
7. Polish: CI checks, preview deploys, this README as a walkthrough

Between 3 and 4 the site got its redesign: one page with a 3D server rack
drawn as ASCII (`src/home`). It started as a prototype on `/lab` (it's in
the history if you're curious) and took over the home page once it was good
enough. Click a unit and its section opens in a window, with its own URL.
