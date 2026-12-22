// The Setup page: hardware and tools, in groups.

export type SetupGroup = {
  heading: string
  items: { name: string; note: string }[]
}

export const setup: SetupGroup[] = [
  {
    heading: 'Homelab',
    items: [
      {
        name: 'Main server',
        note: 'AMD Ryzen 2700X, 64 GB of RAM, an Intel Arc A380, and about 100 TB of spinning disk (plus some SSDs). Runs Proxmox, with about thirty containers and a few VMs.',
      },
      { name: 'Backup server', note: 'An OptiPlex 3050 running Proxmox Backup Server.' },
      { name: 'Router and firewall', note: 'An OptiPlex 7040 running OPNsense.' },
      { name: 'Network', note: 'A managed PoE switch and one Wi-Fi 7 access point.' },
    ],
  },
  {
    heading: 'Building this site',
    items: [
      { name: 'React + Vite + TypeScript', note: 'The pages, and the tools that build them.' },
      { name: 'Tailwind, Motion, and three.js', note: 'The look, the windows, and the rack.' },
      { name: 'Supabase', note: 'Database and sign-in, for the guestbook, likes, and comments.' },
      { name: 'Cloudflare Workers', note: 'Hosting, deployed on every push to GitHub.' },
      { name: 'Claude Code', note: 'The goat.' },
    ],
  },
]
