// The projects shown on the Projects page.

export type Project = {
  // Short and URL-safe: the redesign opens each project at /projects/<id>.
  // Likes need it in the database too: a new project needs a migration with
  //   insert into public.items (id, kind) values ('projects/<id>', 'project');
  id: string
  name: string
  summary: string
  stack: string
  status: string
  art: string
  // Optional fields end in `?`: a project can have no links at all.
  links?: { label: string; url: string }[]
}

export const projects: Project[] = [
  {
    id: 'homelab',
    name: 'My homelab',
    stack: 'Proxmox · Ansible · OPNsense',
    status: 'In use',
    art: '[::::::] •\n[======] •\n[======] •',
    summary:
      'A Proxmox server running about thirty services (media, home automation, an AI stack), a backup server and a segmented network. Built by hand, now being moved to Ansible one service at a time.',
    links: [
      { label: 'About the lab', url: 'https://blog.showers.dev/about/' },
      { label: 'Progress so far', url: 'https://blog.showers.dev/converted/' },
      { label: 'Code', url: 'https://github.com/andrewshowers/homelab' },
    ],
  },
  {
    id: 'blog',
    name: 'blog.showers.dev',
    stack: 'Hugo · Cloudflare Workers',
    status: 'Published',
    art: '┌───────┐\n│ ≡ ─── │\n└───────┘',
    summary:
      'Where I write about my homelab. A static Hugo site with no JavaScript, hosted on Cloudflare Workers.',
    links: [{ label: 'Read it', url: 'https://blog.showers.dev' }],
  },
  {
    id: 'this-site',
    name: 'hello.showers.dev',
    stack: 'React · Three.js · Supabase',
    status: 'You’re here',
    art: '┌───────┐\n│ >_    │\n└───────┘',
    summary:
      'This site: a worked example for people learning to build with React, Supabase, Cloudflare, and AI tools. The repo is built in small steps you can follow.',
    links: [{ label: 'Source', url: 'https://github.com/andrewshowers/hello-showers-dev' }],
  },
  {
    id: 'agent-workflow',
    name: 'How I work with AI',
    stack: 'GitHub · Claude Code · Codex',
    status: 'In use · Evolving',
    art: '○───┬───►\n    │   │\n    └───┘',
    summary:
      'Most of the time, developing a new feature starts with a conversation with Claude Code on my laptop.',
  },
]
