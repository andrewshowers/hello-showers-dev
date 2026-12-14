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
| Backend | [Supabase](https://supabase.com) | Database (Postgres) and sign-in, for the guestbook |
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

## How it gets online

I never deploy by hand. Every push to `main` runs
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which installs
the packages, refuses to go any further if there are type or lint errors, and
then runs `npx cf deploy`. That builds the site and uploads it to Cloudflare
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
- [`supabase/tests/guestbook_rls.sql`](supabase/tests/guestbook_rls.sql):
  pretends to be different visitors and tries to break the rules. Paste it
  into Supabase's SQL Editor and run it; it cleans up after itself.

The page only decides which buttons to show. If it showed the wrong ones,
the database would still say no. That's the whole idea.

## Milestones

Each finished milestone has a git tag, so you can see the code as it was then
(for example `git checkout 01-scaffold`).

1. **Scaffold** (`01-scaffold`): a Vite + React + TypeScript starter, set up to deploy on Cloudflare
2. **Pages** (`02-pages`): pages and routing, real content
3. **Custom domain** (`03-domain`): the site at hello.showers.dev, deployed by GitHub Actions
4. **Guestbook** (`04-guestbook`): Supabase sign-in (GitHub or email) and the guestbook
5. Row Level Security: who can read and write what
6. Likes and comments
7. Polish: CI checks, preview deploys, this README as a walkthrough

Between 3 and 4 the site got its redesign: one page with a 3D server rack
drawn as ASCII (`src/home`). It started as a prototype on `/lab` (it's in
the history if you're curious) and took over the home page once it was good
enough. Click a unit and its section opens in a window, with its own URL.
