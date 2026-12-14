// Posts live on the blog (blog.showers.dev). This list is what the Writing
// page shows; each entry links out to the full post.

// A "type" describes the shape of the data. TypeScript checks every entry
// below against it, so a typo like `tilte` is an error before the site runs.
export type Post = {
  title: string
  date: string // YYYY-MM-DD
  minutes: number
  description: string
  url: string
}

export const posts: Post[] = [
  {
    title: 'Separation of Repo and State',
    date: '2026-10-10',
    minutes: 6,
    description:
      "How I made my homelab's Ansible code public while keeping the inventory, addresses, and secrets private.",
    url: 'https://blog.showers.dev/posts/separation-of-repo-and-state/',
  },
]
