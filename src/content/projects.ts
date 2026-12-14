// The projects shown on the Projects page.

export type Project = {
  // Short and URL-safe: the redesign opens each project at /projects/<id>.
  id: string
  name: string
  summary: string
  // Optional fields end in `?`: a project can have no links at all.
  links?: { label: string; url: string }[]
}

export const projects: Project[] = [
  {
    id: 'homelab',
    name: 'My homelab',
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
    summary:
      'Where I write about my homelab. A static Hugo site with no JavaScript, hosted on Cloudflare Workers.',
    links: [{ label: 'Read it', url: 'https://blog.showers.dev' }],
  },
  {
    id: 'this-site',
    name: 'hello.showers.dev',
    summary:
      'This site: a worked example for people learning to build with React, Supabase, Cloudflare, and AI tools. The repo is built in small steps you can follow.',
    links: [{ label: 'Source', url: 'https://github.com/andrewshowers/hello-showers-dev' }],
  },
]
