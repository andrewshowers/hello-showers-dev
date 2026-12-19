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
import { site } from '../content/site'
import { posts } from '../content/posts'
import { projects } from '../content/projects'
import { setup } from '../content/setup'
import { LazyGuestbook } from './LazyGuestbook'
import { LazyComments, LazyLikes } from './LazyReactions'
import { ProjectDetail } from './ProjectDetail'
import { guideId, originalId, variantId } from './guidePreview'

const listedProjects = [...projects]
if (import.meta.env.DEV) {
  const guide = projects.find(project => project.id === guideId)!
  const stack = 'Local preview · Compare both drafts'
  listedProjects.push(
    { ...guide, id: originalId, name: 'AI · Original draft', stack },
    { ...guide, id: variantId, name: 'AI · Personal draft', stack },
  )
}

// Tailwind classes shared by the lists inside the windows.
const list = 'border-t border-line'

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
  article?: boolean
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
            <h3>[ {group.heading} ]</h3>
            <dl className={list}>
              {group.items.map((item) => (
                <div key={item.name} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[32%_1fr] sm:gap-4">
                  <dt className="font-medium">{item.name}</dt>
                  <dd className="text-dim">{item.note}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <Link to="/projects/agent-workflow">How I work with AI</Link>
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
        {listedProjects.map((project) => (
          <li key={project.id}>
            <Link
              to={`${here}/${project.id}`}
              aria-current={openItem === project.id}
              className="group flex items-center gap-4 border-b border-line px-2 py-4 no-underline aria-[current=true]:bg-ink aria-[current=true]:text-paper"
            >
              <span aria-hidden="true" className="whitespace-pre text-[11px]/[1.1]">{project.art}</span>
              <span className="min-w-0 grow">
                <span className="block wrap-anywhere font-medium">{project.name}</span>
                <span className="text-xs text-dim group-hover:text-inherit group-aria-[current=true]:text-inherit">
                  {project.stack}
                </span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    ),
    // Each project's own window: the whole summary and its links.
    items: listedProjects.map((project) => ({
      id: project.id,
      title: project.name,
      article: [guideId, originalId, variantId].includes(project.id),
      body: () => <ProjectDetail project={project} />,
    })),
  },
  {
    id: 'writing',
    title: 'Writing',
    note: 'write-ups about my homelab, on the blog',
    kind: 'storage',
    height: 2,
    // The list, newest first. Each post opens its own window.
    body: (here, openItem) => (
      <>
        <h3>From <a href={site.links.blog}>blog.showers.dev</a></h3>
        <ol className={list}>
          {[...posts].reverse().map((post) => (
            <li key={post.id}>
              <Link
                to={`${here}/${post.id}`}
                aria-current={openItem === post.id}
                className="group block border-b border-line px-2 py-4 no-underline aria-[current=true]:bg-ink aria-[current=true]:text-paper"
              >
                <span className="mb-2 flex justify-between text-xs text-dim group-hover:text-inherit group-aria-[current=true]:text-inherit">
                  <time dateTime={post.date}>{post.date}</time>
                  <span>~{post.minutes} min read</span>
                </span>
                <span className="text-base font-medium">
                  {post.title} <span aria-hidden="true">→</span>
                </span>
                <span className="mt-2 block text-dim group-hover:text-inherit group-aria-[current=true]:text-inherit">
                  {post.description}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </>
    ),
    // Each post's own window: a link to read it on the blog, likes, comments.
    items: posts.map((post) => ({
      id: post.id,
      title: post.title,
      body: () => (
        <>
          <p className="flex justify-between text-xs text-dim">
            <time dateTime={post.date}>{post.date}</time>
            <span>~{post.minutes} min read</span>
          </p>
          <p>{post.description}</p>
          <p>
            <a href={post.url}>Read it on blog.showers.dev ↗</a>
          </p>
          {/* signInBelow: the comments have the sign-in form, so the like
              button uses theirs instead of showing a second one. */}
          <LazyLikes itemId={`writing/${post.id}`} signInBelow />
          <LazyComments itemId={`writing/${post.id}`} />
        </>
      ),
    })),
  },
  {
    id: 'guestbook',
    title: 'Guestbook',
    note: 'sign in and say hi',
    kind: 'blank',
    height: 2,
    body: () => <LazyGuestbook />,
  },
]

export function findSection(id: string | undefined) {
  return sections.find((section) => section.id === id)
}
