// The sections that open as floating windows. Each one has its own URL
// (/<id>), a place in the rack, and the
// content shown inside its window. Content still comes from src/content, so
// nothing is written twice.
//
// A section can also have items, each with its own window and URL
// (/projects/homelab). An item's window opens beside its section's.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { About } from './About'
import { posts } from '../content/posts'
import { projects } from '../content/projects'
import { setup } from '../content/setup'

// Tailwind classes shared by the lists inside the windows.
const heading = 'mb-3 text-[11px] tracking-[0.12em] text-dim uppercase'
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
  // The window's content. `here` is the window's own URL, for links to its
  // items; `openItem` is the id of the item whose window is open, if any.
  body: (here: string, openItem?: string) => ReactNode
  items?: Item[]
}

// Something inside a section that gets a window of its own.
export type Item = {
  id: string
  title: string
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
            <h3 className={heading}>{group.heading}</h3>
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
    // The list: one line per project. Each opens its own window.
    body: (here, openItem) => (
      <ul className={list}>
        {projects.map((project, i) => (
          <li key={project.id}>
            {/* "group": the dim text brightens when the link is hovered. */}
            <Link
              to={`${here}/${project.id}`}
              aria-current={openItem === project.id}
              className={`${row} group no-underline aria-[current=true]:bg-ink aria-[current=true]:text-paper`}
            >
              <span className="text-dim group-hover:text-inherit group-aria-[current=true]:text-inherit">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>
                {project.name} <span aria-hidden="true">-&gt;</span>
              </span>
              {/* Just the first sentence here; the project's window has it all. */}
              <span className={`${note} group-hover:text-inherit group-aria-[current=true]:text-inherit`}>
                {project.summary.split('. ')[0]}.
              </span>
            </Link>
          </li>
        ))}
      </ul>
    ),
    // Each project's own window: the whole summary and its links.
    items: projects.map((project) => ({
      id: project.id,
      title: project.name,
      body: () => (
        <>
          <p>{project.summary}</p>
          {project.links && (
            <>
              <h3>Links</h3>
              <ul className={list}>
                {project.links.map((link) => (
                  <li key={link.url} className="border-b border-line py-2">
                    <a href={link.url}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ),
    })),
  },
  {
    id: 'writing',
    title: 'Writing',
    note: 'write-ups about my homelab, on the blog',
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
