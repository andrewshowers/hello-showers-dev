# hello.showers.dev

A personal website built as a worked example for people learning to build
projects with modern web tools and AI. It is built in small milestones, so you
can check out any step and see how the project grew.

It runs at **https://hello.showers.dev**.

## The stack

| Part | Tool | What it does |
| --- | --- | --- |
| Frontend | [React](https://react.dev) + [Vite](https://vite.dev) + [TypeScript](https://www.typescriptlang.org) | The pages you see, and the tooling that builds them |
| Styling | [Tailwind CSS](https://tailwindcss.com) + [Motion](https://motion.dev) | Classes for the look; animation for the windows |
| 3D | [three.js](https://threejs.org) | The server rack on the home page, drawn as ASCII by a custom shader |
| Backend | [Supabase](https://supabase.com) | Database (Postgres) and sign-in (coming in a later milestone) |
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

Every push to the `main` branch on GitHub runs
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It installs
the packages, stops if there are type or lint errors, then runs
`npx cf deploy`, which builds the site and uploads it to Cloudflare as a
Worker named `hello-showers-dev`. How the Worker runs is set in
[`cloudflare.config.ts`](cloudflare.config.ts). The one setting worth knowing:
unknown paths like `/projects/homelab` get `index.html`, so React can show the
right page instead of Cloudflare answering 404.

The workflow needs two things in the GitHub repo, under Settings → Secrets
and variables → Actions:

- a secret, `CLOUDFLARE_API_TOKEN`: a token that can deploy this Worker and
  nothing else
- a variable, `CLOUDFLARE_ACCOUNT_ID`: your Cloudflare account ID (not a
  secret)

### The custom domain

A new Worker lives at `https://<name>.<your-account>.workers.dev`. To serve it
at your own address, the domain has to be on Cloudflare first (its DNS managed
there). Then, in the Cloudflare dashboard:

1. Workers & Pages → your Worker → the **Domains** tab.
2. **Add Domain**, type the subdomain (here `hello`, on `showers.dev`),
   enabled for **Production**, then **Add domain**.

Cloudflare creates the DNS record and the HTTPS certificate for you, usually
within a minute or two. Don't add a DNS record by hand first: if one already
exists for that name, adding the domain fails.

The domain is attached in the dashboard, not in `cloudflare.config.ts`, on
purpose. The deploy token can only deploy the Worker, so it would fail if
the config asked it to change domains. A deploy that doesn't mention domains
leaves the attached one alone.

## Milestones

Each finished milestone has a git tag, so you can see the code as it was then
(for example `git checkout 01-scaffold`).

1. **Scaffold** (`01-scaffold`): a Vite + React + TypeScript starter, set up to deploy on Cloudflare
2. **Pages** (`02-pages`): pages and routing, real content
3. **Custom domain:** the site at hello.showers.dev, deployed by GitHub Actions
4. Supabase: sign-in and the guestbook
5. Row Level Security: who can read and write what
6. Likes and comments on posts
7. Polish: CI checks, preview deploys, this README as a walkthrough

Between 3 and 4 the site gets its redesign: one page with a 3D server rack
drawn as ASCII (`src/home`). Click a unit and its section opens in a window,
with its own URL.
