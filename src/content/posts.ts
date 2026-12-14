// Posts live on the blog (blog.showers.dev). This list is what the Writing
// window shows. Each post also gets a window here, at /writing/<id>, with a
// link to the full post plus likes and comments.
//
// Adding a post? Likes and comments need it in the database too: add a
// migration with
//   insert into public.items (id, kind) values ('writing/<id>', 'post');

// A "type" describes the shape of the data. TypeScript checks every entry
// below against it, so a typo like `tilte` is an error before the site runs.
export type Post = {
  // Short and URL-safe: the post's window is at /writing/<id>. Use the same
  // slug as the blog, so the two match.
  id: string
  title: string
  date: string // YYYY-MM-DD
  minutes: number
  description: string
  url: string
}

export const posts: Post[] = [
  {
    id: 'separation-of-repo-and-state',
    title: 'Separation of Repo and State',
    date: '2026-10-10',
    minutes: 6,
    description:
      "How I made my homelab's Ansible code public while keeping the inventory, addresses, and secrets private.",
    url: 'https://blog.showers.dev/posts/separation-of-repo-and-state/',
  },
]
