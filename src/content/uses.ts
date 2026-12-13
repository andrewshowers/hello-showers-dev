// The Uses page: hardware and tools, in groups.

export type UsesGroup = {
  heading: string
  items: { name: string; note: string }[]
}

export const uses: UsesGroup[] = [
  {
    heading: 'Homelab',
    items: [
      { name: 'Main server', note: 'AMD Ryzen, 64 GB RAM, Intel Arc A380, ZFS on SSD and HDD. Runs Proxmox.' },
      { name: 'Backup server', note: 'An OptiPlex 3050 running Proxmox Backup Server.' },
      { name: 'Router and firewall', note: 'An OptiPlex 7040 running OPNsense.' },
      { name: 'Network', note: 'A managed PoE switch and one Wi-Fi 7 access point.' },
    ],
  },
  {
    heading: 'Building this site',
    items: [
      { name: 'React + Vite + TypeScript', note: 'The pages, and the tools that build them.' },
      { name: 'Supabase', note: 'Database and sign-in (coming with the guestbook).' },
      { name: 'Cloudflare Workers', note: 'Hosting, deployed on every push to GitHub.' },
      { name: 'Claude Code', note: 'The AI that helped write it.' },
    ],
  },
]
