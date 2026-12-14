# hello.showers.dev

A personal website built as a worked example for people learning to build
projects with modern web tools and AI. It is built in small milestones, so you
can check out any step and see how the project grew.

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

## Milestones

1. **Scaffold:** a Vite + React + TypeScript starter, set up to deploy on Cloudflare
2. Pages and routing, real content
3. Custom domain
4. Supabase: sign-in and the guestbook
5. Row Level Security: who can read and write what
6. Likes and comments on posts
7. Polish: CI checks, preview deploys, this README as a walkthrough

Between 3 and 4 the site gets its redesign: one page with a 3D server rack
drawn as ASCII (`src/home`). Click a unit and its section opens in a window,
with its own URL.
