# hello.showers.dev

This is my personal site, and also a worked example for anyone learning to
build real projects with modern web tools and AI. I tag each milestone as
I finish it, so you can check out any step and see how the site grew
(mistakes and all).

It lives at **https://hello.showers.dev**. Click a unit in the rack.

Want to follow along from the first milestone? [Build it with me](#build-it-with-me).

## Why it exists

I enjoy helping people learn computer science, and the question I hear most is
some version of "okay, but how do I actually build something?" Tutorials stop
right before the parts that get messy: deploying, domains, sign-in, and
keeping strangers out of your database. This repo is my answer: a real site,
built in the open, one step at a time.

I've built this site with a notable amount of help from AI (Claude Code +
Codex). Part of what I want to show with this project is how you can use
these tools to build something that otherwise might feel daunting.

[How I work with AI](https://hello.showers.dev/projects/agent-workflow)
walks through how I build features for this site, from talking through an
idea with Claude on my laptop to reviewing a pull request and deploying it.

I also think it's important to make an effort to understand what
you're building, so if you're here to learn, I encourage you not to one-shot
your website.

## The stack

| Part | Tool | What it does |
| --- | --- | --- |
| Frontend | [React](https://react.dev) + [Vite](https://vite.dev) + [TypeScript](https://www.typescriptlang.org) | The pages you see, and the tooling that builds them |
| Styling | [Tailwind CSS](https://tailwindcss.com) + [Motion](https://motion.dev) | Classes for the look; animation for the windows |
| 3D | [three.js](https://threejs.org) | The server rack on the home page, drawn as ASCII by a custom shader |
| Backend | [Supabase](https://supabase.com) | Postgres and sign-in for the guestbook, likes, and comments |
| Hosting | [Cloudflare Workers](https://developers.cloudflare.com/workers/) | Serves the site worldwide; redeploys on every push to `main` |

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 (the version is in `.nvmrc`; with
[nvm](https://github.com/nvm-sh/nvm), run `nvm use`) and
[pnpm](https://pnpm.io/installation) 12. The exact pnpm version is the
`packageManager` field in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

`--frozen-lockfile` installs exactly the versions in `pnpm-lock.yaml`.
pnpm's settings are in [`pnpm-workspace.yaml`](pnpm-workspace.yaml): which
packages may run a script while installing, and a 3-day wait before a newly
published version gets installed.

Then open the address it prints (usually http://localhost:5173).

**If you sign the guestbook on localhost, I'll see it.** The address in
[`src/lib/supabase.ts`](src/lib/supabase.ts) points straight at my live
database. If you want to play around with posting and deleting messages,
the browser tests give you a fake visitor and empty tables for each test.

Install Chromium once, then run the tests. On Linux, `--with-deps` can
ask for your sudo password to install system packages.

```sh
pnpm exec playwright install --with-deps chromium --only-shell
pnpm run test:browser
```

| Command | What it does |
| --- | --- |
| `pnpm run dev` | Starts a local server that reloads as you edit |
| `pnpm run build` | Type-checks and builds the site for deployment |
| `pnpm run lint` | Checks the code for common mistakes |
| `pnpm run deploy` | Deploys to Cloudflare from your computer (normally GitHub does this) |
| `pnpm run test:browser` | Opens the site in Chromium and checks navigation, accessibility, the guestbook, likes, and comments |
| `pnpm run test:built` | Builds the site, serves it the way Cloudflare does, and checks each address's link preview, the sitemap and the 404 page |
| `pnpm run test:db` | Tests the database rules in a throwaway copy of the database (needs [Docker](https://docs.docker.com/get-docker/)) |
| `pnpm run db:stop` | Stops the local database and keeps its data for next time |

## How it gets online

A pull request runs [the checks](.github/workflows/checks.yml). GitHub
installs the packages, checks types and lint, builds the site, runs the
database tests, and opens the site in Chromium. The browser tests use a
[stand-in for Supabase](tests/database.js) so they can even try things
like losing the connection halfway through a visit.

A push to `main` runs [the deploy workflow](.github/workflows/deploy.yml).
It calls those same checks first. Once they pass, a separate job runs
`pnpm exec cf deploy` to build and upload the Worker named `hello-showers-dev`.

How the Worker runs is set in [`cloudflare.config.ts`](cloudflare.config.ts).
There's no server code: Cloudflare sends the built files as they are. The
build writes one HTML file per address (`/projects/homelab` gets
`projects/homelab.html`), each with that page's title and description, so a
shared link previews as the page it points to. [`src/pages.ts`](src/pages.ts)
lists the addresses, from the same content the site shows, and
[`vite/pageHtml.ts`](vite/pageHtml.ts) writes the files and `sitemap.xml`. Any
other address gets `404.html`: the same React app, which says nothing lives
there, and asks search engines not to list it.

The workflow needs two things in the GitHub repo, under Settings → Secrets
and variables → Actions:

- a secret, `CLOUDFLARE_API_TOKEN`: a token that can deploy this Worker and
  nothing else
- a variable, `CLOUDFLARE_ACCOUNT_ID`: your Cloudflare account ID (not a
  secret)

### The custom domain

Cloudflare gives you an address that looks something like
`https://<name>.<your-account>.workers.dev`. There's nothing wrong with
using that, but I already own a domain and I'd like to get my money's worth
out of it.

To use your own domain, Cloudflare needs to manage its DNS. In the
Cloudflare dashboard, follow these steps.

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
which is where things get interesting. Visitors sign in through
[Supabase](https://supabase.com) with either GitHub or their email, and then
leave one message they can edit or delete later.

Email sign-in has no passwords. I don't want that password you use for
every. single. website.

Supabase emails a 6-digit code and a link, and either one of them will sign
you in. Supabase's built-in email is only meant for testing, so the real
emails go out through [Resend](https://resend.com) from
`noreply@hello.showers.dev`.

Setting that up was all dashboard work with no coding needed. Add the
domain in Resend, put its DNS records in Cloudflare (Resend can do that for
you, no copying by hand), make a send-only API key, and paste it into
Supabase's SMTP settings. The key lives in Supabase and never in this repo.

If you sign in by email with the same address as your GitHub account,
Supabase treats you as the same person, so you still get one entry (nice
little bonus feature I found while testing lol).

The browser talks to the database directly, using the keys in
[`src/lib/supabase.ts`](src/lib/supabase.ts). Those keys are public on
purpose (every visitor gets them), so they can't be what keeps the data
safe.

That job belongs to **Row Level Security**. The rules live in the database
and check every single read and write. Anyone can read entries. A signed-in
visitor can only add, change, or delete their own, and nobody can post as
someone else or backdate an entry.

- [`supabase/migrations/`](supabase/migrations/): this is the SQL that builds the
  table and its rules, oldest first. Each file is commented.
- [`supabase/tests/`](supabase/tests/): these are tests that pretend to be different
  visitors and try to break the rules.

The page is only in charge of deciding which buttons to show. If it were to
show the wrong ones, the database would still say no. Basic security for ya!

### Testing the rules

Rules you can't see are rules you can quietly break. A policy with a typo
might never throw an error. It just lets the wrong person edit the wrong
row, and everything looks fine until it isn't. This is why the rules have
tests, and the tests run before every deploy.

The tests also arguably serve as documentation, mainly for AI if we're being
honest.

The tests use [pgTAP](https://pgtap.org), a testing library for Postgres.
Each test is one line of SQL that passes or fails, like "A cannot post as B"
or "a message over 280 characters is refused". `pnpm run test:db` uses the
Supabase CLI to start Postgres in Docker and runs everything in
`supabase/tests/`. On the first run, the CLI builds the database from
`supabase/migrations/`. On later runs it can reuse the local database.
GitHub Actions does the same thing before deploying, and a failing test stops
the deploy. The tests never connect to the real database, so there are no
secrets involved.

Two things this caught or proved while I set it up:

- **The migrations couldn't build a fresh database.** One of them changed a
  function that only exists in the hosted project, so it failed everywhere
  else. If I'd ever had to rebuild the project from this repo, that's when I
  would have found out. It now checks the function is there first.
- **The tests can fail.** I loosened one rule on purpose (anyone can edit any
  entry) and the "A could not edit or delete B's entry" test went red.
  If I can intentionally break something and the test still passes, I might
  as well not have the test.

## Likes and comments

I wanted to add a feature that let users like projects and posts, as well as
comment on posts. The posts themselves stay on the blog, which is static and
runs no JavaScript, and for now I want to keep it that way.

Each post gets a window here instead, at `/writing/<post>`, with a link to
read it, a like button, and comments. This is kind of an awkward compromise,
but I'm still deciding what role both of these sites play, so this will have
to do for now.

It's the same idea as the guestbook, with a few new rules worth reading in
[the migration](supabase/migrations/20261214205701_likes_and_comments.sql):

- **You can only like things that exist.** An `items` table lists every
  project and post, and likes and comments must point at one of them. A new
  post needs a row there too (a one-line migration; `src/content/posts.ts`
  says how). I know this sounds stupid, but you don't want to allow
  comments without a post.
- **One like each + likes stay private.** The database refuses
  a second like from the same person. You can see your own likes (so the
  button knows to say "Liked"), but nobody else's. Everyone sees the totals
  through a small function, `like_counts()`, that runs with extra rights so
  it can count rows you can't see and returns just the item IDs and counts.
  Supabase's security checks (Advisors in the dashboard) flag that function,
  and that's fine. It's on purpose, and the warning says as much ("if that
  is not intentional").
- **Comments go on posts only.** Even if I added a comment button to a
  project window, the database would still say no.
- **Each account can post five comments in any ten minutes.** The
  [limit](supabase/migrations/20261222025000_comment_rate_limit.sql) applies
  across posts. The database keeps the last five posting times in a private
  table, so deleting a comment doesn't free up a spot. Edits don't count.
- **Comments show up straight away.** Like the guestbook, there's no approval
  queue. If something nasty shows up, I'll probably never see it, but if
  I do, I'll cry, get upset, and then delete it.

The [database](supabase/migrations/20261222025545_site_owner.sql) compares
each message's author with the site owner in a private table. The new
read-only views return two flags. `is_owner` earns the author badge and
`is_mine` shows the visitor their own edit controls. Neither view returns
account IDs. A fresh database has no owner and shows no badges.

Keep the owner unset until the updated client is live and a follow-up
migration removes public access to the original tables' `user_id` columns.
Otherwise readers could match a badge to an account ID using the message ID.

Before each deploy, 73 [pgTAP tests](supabase/tests/) check the database
rules for the guestbook, likes, comments, and site owner. A [separate
check](scripts/check-items.mjs) compares the IDs and kinds of posts and
projects with the local database.

All 73 database tests could pass and my website could still be completely
broken. To avoid this, there are [browser tests](tests/site.spec.ts) that
actually open the site, click buttons, fill out forms, and make sure things
happen the way they're supposed to.

### Adding a post or project

1. Add the entry to [posts.ts](src/content/posts.ts) or
   [projects.ts](src/content/projects.ts). Pick an ID you can keep. It's part
   of the URL and connects the item to its likes and comments.
2. Run `pnpm exec supabase migration new add_item`. In the new SQL file, insert
   the matching row. For a post with the ID `my-post`, write
   `insert into public.items (id, kind) values ('writing/my-post', 'post');`.
   For a project, use `'projects/my-project'` and `'project'`.
3. If the local database is running, apply the migration with
   `pnpm exec supabase migration up --local`. Run `pnpm run test:db`. Starting a
   fresh database applies the migrations automatically.
4. Apply the migration to the hosted database before pushing the site.
   The deploy workflow runs tests on a separate database and leaves the
   hosted one alone.

   With the CLI in this repo, link your project once with `pnpm exec supabase link`.
   Check the target and pending changes with `pnpm exec supabase db push --remote --dry-run`.
   The CLI defaults to the local database. `pnpm exec supabase db push --remote` applies any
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

## Build it with me

If I handed you the finished repo and said "start with the 3D renderer,"
you'd be here a while. The first version was a starter page with a button,
so do yourself a favor and start there.

Each tag is a copy of the project at the end of that step. In a fresh
clone, you can run the first one like this.

```sh
git switch --detach 01-scaffold
pnpm import
pnpm install --frozen-lockfile --allow-build=workerd
pnpm run dev
```

The tags were made with npm, so they have npm's `package-lock.json`
instead of a `pnpm-lock.yaml`. `pnpm import` writes a `pnpm-lock.yaml` with
the same versions. `--allow-build=workerd` lets Cloudflare's local runtime
finish installing, and pnpm saves that choice in a new `pnpm-workspace.yaml`.

Stop the server with Ctrl+C. Delete the two files pnpm made
(`rm pnpm-lock.yaml pnpm-workspace.yaml`), switch to the next tag, and run
the three pnpm commands again. Git won't switch back to `main` while those
files are there, because `main` has its own copies. "Detached" means you're looking at a point in history. If
you want to keep an experiment, give it a branch with
`git switch -c my-experiment`. Use `git switch main` to come back.

### 1. Get something on the screen · `01-scaffold`

Open `index.html` and look for the empty div called `root`. Where did the
rest of the page come from? Follow the script into `src/main.tsx` and then
`src/App.tsx`. Change some text and save. Vite updates the browser while
the server is running.

I got this version online early. When you're figuring out a deploy, it
helps to know exactly what the page should look like.

### 2. Give each page an address · `02-pages`

Say I finish another project and want to put it on the site. How much
React do I have to write?

Open `src/content/projects.ts` beside `src/pages/Projects.tsx`. Copy an
entry in the first file, give it a different name, and save. Now look
in the second file for the bit that just built you a new listing.

Find the route for that page in `src/App.tsx` and keep an eye on what
happens to it in the next step.

### 3. Put it on a domain · `03-domain`

This is also where I got a little carried away and decided my personal
website needed a fully interactive 3D server rack rendered in ASCII.

Did it need one? Ehhhhhh debatable. Ok probably not...

But that's kind of the whole point of a project like this. A lot of
what I've learned has come from doing stuff just because I could.

Now, if you're thinking "great, Andrew's about to explain how the shaders
work," I've got some bad news for both of us lol. I still don't fully
understand how they work.

But would I have even known what questions to ask about shaders before
starting this project? Probably not. I'd consider that progress.

When I'm genuinely interested in something, I keep coming back to it,
and a lot more of what I learn sticks. I can't say I've ever been
particularly inclined to go back and study for a test I've already taken.

Open a project, copy its address, and refresh. The windows come back.
Look at `src/home/Home.tsx` and see how much of the screen it can put
back together from the URL alone. Then turn off the effects and try it
again. The index and rack both take you to the same addresses.

The [deployment notes](#how-it-gets-online) explain why refreshing a link
works once it's on Cloudflare.

### 4. Let somebody write back · `04-guestbook`

Up to here, changing the content meant changing a file. A visitor signing
the guestbook should be able to leave a message without sending me a pull
request.

Open `src/home/Guestbook.tsx` and find the insert. Compare what the form
sends with what ends up in the table in `supabase/migrations/`. Who filled
in the date? Where did the visitor's ID come from?

Remember that localhost still talks to my guestbook. If you want to try
signing it, editing your entry, and deleting it again, please use your
own Supabase project or the browser tests in step 7.

### 5. Check who can change what · `05-rls`

The guestbook already had database rules. Now I wanted a way to tell if
I'd broken one. Start Docker and run `pnpm run test:db`. Open
`supabase/tests/database/guestbook.test.sql` and follow the two visitors
through the test. Before you read the expected result, guess what happens
when the second person tries to edit the first person's entry.

The [testing notes](#testing-the-rules) explain what broke the first time
I built a database from scratch. There's a wrinkle when you switch tags,
too. Git changes the files, but `pnpm run db:stop` keeps the database.
That can leave you running step 6's tests against step 5's tables.

**Only if this is a throwaway database**, run `pnpm run db:stop --no-backup`
before switching tags. That deletes this project's local Supabase data,
so the next `pnpm run test:db` builds a fresh database from the new tag.
Even a second copy of this repo on the same computer uses the same local
database by default. To run tests side by side, give each checkout its own
`AGENT_PORT_BASE` as described in [CLAUDE.md](CLAUDE.md#running-tests-in-parallel-checkouts).

### 6. Give a post a conversation · `06-likes-comments`

Run `pnpm run test:db` again, then open Writing on the site and pick a post.
Trace its ID from `src/content/posts.ts` to `src/home/sections.tsx` and
then to the `items` table. That same ID is how a comment finds its post.
The [likes and comments section](#likes-and-comments) explains why the
database keeps a list of posts too.

Claude Code ran the script that checks that list. It passed. Codex ran it
too. It passed.

[We pushed it to GitHub and it immediately
failed](https://github.com/andrewshowers/hello-showers-dev/actions/runs/49395815357)
(yikes).

All 42 database tests passed, but the very next step failed with this error.

```text
TypeError: Cannot read properties of undefined (reading 'sort')
```

The script was trying to sort a list. Where'd the list go?

It turns out the Supabase CLI changes the format of its output when it
detects an AI agent. Claude Code and Codex both got an object with the list
under `rows`. GitHub got the list itself.

Having a second AI check the first one's work doesn't guarantee it'll catch
the mistake. In this case, both tools could've run the script a hundred
times and still never seen what GitHub was getting.

Run `git show 35454c2` to see how little code it took to fix that.
[The next deploy passed](https://github.com/andrewshowers/hello-showers-dev/actions/runs/49396514758).

### 7. Try it as a visitor

On `main`, run `pnpm install --frozen-lockfile` again and try the [browser tests](#run-it-on-your-computer).
Look in [the test file](tests/site.spec.ts) for the phone test that opens a
post. It checks that the browser hasn't downloaded the rack. Then it opens
the guide and checks that the download actually happens.

Why bother checking that the rack eventually loads? Well, I could delete the
entire rack from the website and the first half of that test would actually
still pass.

Try changing the test to expect a different number of likes. Read the
failure, undo your edit, and run it again. That same test runs on a pull
request, while there's still time to change the code before anyone sees it.

[Looking after the site](docs/operations.md) covers the parts that carry
on after a deploy, including checking that the guestbook opens and keeping
a copy of the data that isn't in Git.
