// The home page, and the whole site: an ASCII server rack you can click,
// floating windows for each section, and a plain index underneath that works
// without any of the effects.
//
// URLs: /<section> opens a section's window; /<section>/<item> also opens an
// item's window beside it (a project, say). One section at a time.
//
// Keys: Esc closes the top window; with no window open, Esc turns the
// effects (the 3D rack) off and on.

import { AnimatePresence, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { site } from '../content/site'
import { RackBoundary } from './RackBoundary'
import { PHONE, useMediaQuery, usePrefersReducedMotion } from './hooks'
import { Window } from './Window'
import { findSection, sections } from './sections'

// The rack and three.js are big (most of the site's JavaScript). lazy() puts
// them in a separate file that's only downloaded when the rack is shown, so
// the text of the page appears first, and phones (no rack) never fetch it.
const RackScene = lazy(() => import('./RackScene').then((m) => ({ default: m.RackScene })))

export function Home() {
  // The parts of the URL: /<section>/<item>. "*" is set when the URL is
  // longer than that (App.tsx's catch-all route).
  const { section: sectionId, item: itemId, '*': extra } = useParams()
  const active = findSection(sectionId)
  const item = active?.items?.find((it) => it.id === itemId)
  const sectionPath = `/${sectionId}`
  // The URL names something that doesn't exist.
  const lost = extra !== undefined || (sectionId && !active) || (itemId && !item)
  const { pathname } = useLocation()
  // A full-screen box the windows can't be dragged out of.
  const screen = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const reducedMotion = usePrefersReducedMotion()
  const isPhone = useMediaQuery(PHONE)
  const [effects, setEffects] = useState(true)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (itemId) navigate(sectionPath)
      else if (sectionId) navigate('/')
      else setEffects((on) => !on)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sectionId, itemId, sectionPath, navigate])

  // The browser tab's title names the top window, if one is open.
  const top = item ?? active

  return (
    // MotionConfig: with "reduce motion" turned on in the reader's system,
    // Motion keeps fades but skips movement, for every animation inside.
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-paper font-mono text-sm/[1.55] text-ink">
        <title>
          {lost ? `Not found · ${site.name}` : top ? `${top.title} · ${site.name}` : site.name}
        </title>

        <header className="flex items-baseline gap-8 border-b border-line px-6 py-3 text-xs tracking-[0.08em]">
          {/* Capitals come from CSS ("uppercase"), not the text itself: some
              screen readers spell out words typed in capitals, letter by letter. */}
          <Link to="/" className="uppercase no-underline">
            {site.name}
          </Link>
          <span className="text-dim uppercase">Software engineer</span>
          {/* A toggle: aria-pressed tells screen readers whether it's on. */}
          <button
            type="button"
            onClick={() => setEffects((on) => !on)}
            aria-pressed={effects}
            aria-keyshortcuts="Escape"
            className="ml-auto text-dim uppercase hover:text-ink max-md:hidden"
          >
            <span aria-hidden="true">[Esc] </span>Effects{' '}
            <span aria-hidden="true">{effects ? 'on' : 'off'}</span>
          </button>
        </header>

        {/* Intro on the left, rack on the right. Phones: intro only. */}
        <main className="grid min-h-[min(80vh,760px)] grid-cols-[minmax(18rem,2fr)_3fr] border-b border-line p-0 max-md:block max-md:min-h-0">
          <section className="max-w-[34rem] self-center px-6 py-8">
            <p className="text-xs text-dim">
              <span aria-hidden="true">// </span>hello.showers.dev
            </p>
            <h1 className="mt-2 mb-4 text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.15] font-medium tracking-[-0.02em]">
              {site.tagline}
            </h1>
            <p>
              I'm a big believer in personal projects and in doing things "without a reason." Some
              of the best things I've learned came from building something just because I was
              curious. This site is one of them.
            </p>
            <p className="mt-4 text-xs text-dim max-md:hidden"><span aria-hidden="true">-&gt; </span>Click a unit in the rack to open it.</p>
          </section>

          {/* No rack on phones: not drawn, and its file never downloaded. */}
          {effects && !isPhone && (
            // RackBoundary: if the rack fails, a note takes its place.
            // Suspense: shows nothing in its place while its file loads.
            <RackBoundary>
              <Suspense fallback={null}>
                <RackScene activeId={active?.id} reducedMotion={reducedMotion} />
              </Suspense>
            </RackBoundary>
          )}
        </main>

        {/* The plain index: always here, the only navigation on phones. */}
        <section className="p-6" aria-labelledby="index-title">
          <h2 id="index-title" className="mb-3 text-[11px] tracking-[0.12em] text-dim uppercase">
            Index
          </h2>
          <ol className="border-t border-line">
            {sections.map((section, i) => (
              <li key={section.id}>
                {/* "group" lets the spans inside react to the link's hover. */}
                <Link
                  to={`/${section.id}`}
                  aria-current={active?.id === section.id}
                  className="group grid grid-cols-[4rem_12rem_1fr] border-b border-line py-2 no-underline aria-[current=true]:bg-ink aria-[current=true]:text-paper max-md:grid-cols-[2.5rem_1fr]"
                >
                  <span className={indexDim}>{String(i + 1).padStart(2, '0')}</span>
                  <span>{section.title}</span>
                  <span className={`${indexDim} max-md:col-start-2`}>{section.note}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <footer className="px-6 pt-4 pb-8 text-xs text-dim">
          <a href={site.links.blog}>blog</a> / <a href={site.links.github}>github</a> /{' '}
          <a href={site.links.source}>source</a>
        </footer>

        <div ref={screen} className="pointer-events-none fixed inset-2" />

        {/* AnimatePresence lets a window play its exit animation before it's
            removed. mode="wait": the old window leaves before the new one comes. */}
        <AnimatePresence mode="wait">
          {active && (
            <Window
              key={active.id}
              title={active.title}
              path={`/${active.id}`}
              onClose={() => navigate('/')}
              bounds={screen}
            >
              {active.body(sectionPath, item?.id)}
            </Window>
          )}
        </AnimatePresence>
        {/* The section's item window, on top of and beside the section's. */}
        <AnimatePresence mode="wait">
          {active && item && (
            <Window
              key={`${active.id}/${item.id}`}
              title={item.title}
              path={`/${active.id}/${item.id}`}
              onClose={() => navigate(sectionPath)}
              bounds={screen}
              place="detail"
            >
              {item.body()}
            </Window>
          )}
        </AnimatePresence>

        {lost && (
          <p role="status" className="fixed bottom-4 left-4 border border-ink bg-panel px-3 py-2">
            Nothing lives at {pathname}. <Link to="/">Back to the rack</Link>.
          </p>
        )}
      </div>
    </MotionConfig>
  )
}

// Dim text in an index row that brightens with its row (hovered or current).
const indexDim = 'text-dim group-hover:text-inherit group-aria-[current=true]:text-inherit'
