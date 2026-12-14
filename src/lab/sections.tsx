// PROTOTYPE (redesign, /lab route). The sections that open as floating
// windows. Each one has its own URL (/lab/<id>), a place in the rack, and the
// content shown inside its window. Content still comes from src/content, so
// nothing is written twice.

import type { ReactNode } from 'react'
import { About } from '../pages/About'
import { posts } from '../content/posts'
import { projects } from '../content/projects'
import { setup } from '../content/setup'

// Tailwind classes shared by the lists inside the windows.
const heading = 'mb-3 text-[11px] tracking-[0.12em] text-dim'
const list = 'border-t border-line'
const row = 'grid grid-cols-[auto_1fr] gap-x-4 border-b border-line py-2'
const note = 'col-span-full text-dim'

export type Section = {
  id: string
  title: string
  // A one-line note for the index list ("name / what it is").
  note: string
  // What the rack draws for this section, and how tall it is in rack units (U).
  kind: 'patch' | 'switch' | 'server' | 'storage' | 'blank'
  height: number
  body: () => ReactNode
}

export const sections: Section[] = [
  {
    id: 'about',
    title: 'About',
    note: 'who I am, what I care about',
    kind: 'patch',
    height: 1,
    body: () => <About />,
  },
  {
    id: 'setup',
    title: 'Setup',
    note: 'hardware and tools',
    kind: 'switch',
    height: 1,
    body: () => (
      <div className="space-y-5">
        {setup.map((group) => (
          <section key={group.heading}>
            <h3 className={heading}>{group.heading.toUpperCase()}</h3>
            <ul className={list}>
              {group.items.map((item) => (
                <li key={item.name} className={row}>
                  <span>{item.name}</span>
                  <span className={note}>{item.note}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    ),
  },
  {
    id: 'projects',
    title: 'Projects',
    note: 'things I build without a reason',
    kind: 'server',
    height: 4,
    body: () => (
      <ul className={list}>
        {projects.map((project, i) => (
          <li key={project.name} className={row}>
            <span className="text-dim">{String(i + 1).padStart(2, '0')}</span>
            <span>{project.name}</span>
            <span className={note}>
              {project.summary}{' '}
              {project.links?.map((link) => (
                <a key={link.url} href={link.url} className="mr-2">
                  [{link.label}]
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'writing',
    title: 'Writing',
    note: 'homelab write-ups on the blog',
    kind: 'storage',
    height: 2,
    body: () => (
      <ul className={list}>
        {[...posts].reverse().map((post) => (
          <li key={post.url} className={row}>
            <span className="text-dim">{post.date}</span>
            <span>
              <a href={post.url}>{post.title}</a>
            </span>
            <span className={note}>{post.description}</span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'guestbook',
    title: 'Guestbook',
    note: 'coming soon',
    kind: 'blank',
    height: 2,
    body: () => <p>Not plugged in yet. Sign-in and the guestbook arrive with Supabase.</p>,
  },
]

export function findSection(id: string | undefined) {
  return sections.find((section) => section.id === id)
}
