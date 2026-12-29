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
import { pageTitle } from '../pages'
import { Console } from './Console'
import { defaultRack } from './rackOptions'
import { MobileUnit, RackGuide } from './RackGuide'
import { RackBoundary } from './RackBoundary'
import { PHONE, useMediaQuery, usePrefersReducedMotion, useShortcutsSetting } from './hooks'
import { Window } from './Window'
import { findSection, sections } from './sections'

// The rack and three.js are big (most of the site's JavaScript). lazy() puts
// them in a separate file that's only downloaded when the rack is shown, so
// the text of the page appears first, even while the rack loads.
const RackScene = lazy(() => import('./RackScene').then((m) => ({ default: m.RackScene })))

// The visitor's effects choice is remembered in localStorage. A first visit
// (nothing saved) starts with effects on, and blocked storage still works.
const EFFECTS_KEY = 'effects'
function loadEffects() {
  try {
    return localStorage.getItem(EFFECTS_KEY) !== 'off'
  } catch {
    return true // Storage is optional.
  }
}
function saveEffects(on: boolean) {
  try {
    localStorage.setItem(EFFECTS_KEY, on ? 'on' : 'off')
  } catch {
    // Storage is optional.
  }
}

export function Home() {
  // The parts of the URL: /<section>/<item>. "*" is set when the URL is
  // longer than that (App.tsx's catch-all route).
  const { section: sectionId, item: itemId, '*': extra } = useParams()
  const active = findSection(sectionId)
  const item = active?.items?.find((it) => it.id === itemId)
  const sectionPath = `/${sectionId}`
  // The URL names something that doesn't exist.
  const lost = extra !== undefined || (sectionId && !active) || (itemId && !item)
  const { pathname, key: routeKey } = useLocation()
  // A full-screen box the windows can't be dragged out of.
  const screen = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const reducedMotion = usePrefersReducedMotion()
  const isPhone = useMediaQuery(PHONE)
  const finePointer = useMediaQuery('(any-pointer: fine)')
  const [effects, setEffects] = useState(loadEffects)
  // The rack's look, changed from the guide's "Experiment" panel.
  const [options, setOptions] = useState(defaultRack)
  // Which step of "How the rack works" is shown (0-2). null: guide closed.
  const [guideStage, setStage] = useState<number | null>(null)
  // The unit under the mouse or keyboard focus, in the rack or the index.
  // Kept here so hovering one lights up the other.
  const [hovered, setHovered] = useState<string | null>(null)
  // A small window on top of everything: the shortcuts list or the console.
  const [help, setHelp] = useState<'keys' | 'console' | null>(null)
  // The single-key shortcuts (1-5, ?, "help") can be turned off in that list.
  const [shortcuts, setShortcuts] = useShortcutsSetting()
  // With a project open, two windows show. Clicking the list window brings it
  // to the front; this remembers that for the current URL only (routeKey
  // changes on every navigation, so opening another project resets it).
  const [raisedList, setRaisedList] = useState<string | null>(null)
  const frontList = !!item && raisedList === routeKey && !isPhone
  const index = useRef<HTMLOListElement>(null)
  // Close whatever is on top: the help window, then an item, then a section.
  const dismiss = () => {
    if (help) setHelp(null)
    else if (sectionId) navigate(itemId ? sectionPath : '/')
  }
  // Remember the choice whenever it changes.
  useEffect(() => saveEffects(effects), [effects])
  const toggleEffects = () => {
    setEffects((on) => !on)
    setStage(null)
    setHovered(null)
  }

  // Keyboard shortcuts (press ? on the site for the list). One listener on
  // the whole window, added again whenever the values it reads change.
  useEffect(() => {
    // The last few letters typed, to spot the word "help".
    let sequence = ''
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
      if (event.key === 'Escape') {
        if (help) setHelp(null)
        else if (itemId) navigate(sectionPath)
        else if (sectionId) navigate('/')
        else if (isPhone && guideStage !== null) setStage(null)
        else if (finePointer) toggleEffects()
        return
      }
      // Typing in a form (like the guestbook) isn't a shortcut.
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      if (event.key === '?') {
        if (shortcuts) setHelp((shown) => shown ? null : 'keys')
        return
      }
      if (help) return
      if (shortcuts && !sectionId) {
        sequence = (sequence + event.key).slice(-4)
        if (sequence === 'help') {
          // The final key opens a focused input before its text is inserted.
          event.preventDefault()
          setHelp('console')
        }
      }
      // 1-5 open the section with that number in the index.
      const shortcut = shortcuts && sections.find((_, i) => String(i + 1) === event.key)
      if (shortcut) navigate(`/${shortcut.id}`)
      // Up and down move focus through the index links, wrapping round.
      if (!sectionId && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        const links = Array.from(index.current?.querySelectorAll('a') ?? [])
        const current = links.indexOf(document.activeElement as HTMLAnchorElement)
        if (current < 0 && document.activeElement !== document.body) return
        event.preventDefault()
        const next = event.key === 'ArrowDown' ? current + 1 : current < 0 ? -1 : current - 1
        links.at(next % links.length)?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sectionId, itemId, sectionPath, navigate, help, finePointer, isPhone, guideStage, shortcuts])

  // On phones a window fills the screen: stop the page behind it scrolling.
  useEffect(() => {
    if (!isPhone || (!active && !help)) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [isPhone, active, help])

  // Keep the CSS panels in the links until the first frame is drawn.
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  const [requested, setRequested] = useState(false)
  const manual = connection?.saveData && !requested
  const [nearIndex, setNearIndex] = useState(false)
  useEffect(() => {
    if (!isPhone || manual || nearIndex || !index.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNearIndex(true)
    }, { rootMargin: '200px' })
    observer.observe(index.current)
    return () => observer.disconnect()
  }, [isPhone, manual, nearIndex])

  const guide = (
    <RackGuide mobile={isPhone} options={options} change={setOptions}
      stage={guideStage} select={setStage} />
  )
  const showRack = (
    <button className="min-h-11 text-xs underline phone:border-t phone:border-line" onClick={() => setRequested(true)}>
      Show the live rack
    </button>
  )
  const scene = (
    <RackBoundary mobile={isPhone}>
      <Suspense fallback={null}>
        <RackScene
          options={options}
          mobile={isPhone}
          activeId={help ? 'help' : active?.id}
          reducedMotion={reducedMotion}
          hovered={isPhone ? null : hovered}
          onHover={setHovered}
          dismiss={dismiss}
          stage={guideStage ?? 2}
        />
      </Suspense>
    </RackBoundary>
  )

  // The browser tab's title names the top window, if one is open.
  const top = item ?? active

  return (
    // MotionConfig: with "reduce motion" turned on in the reader's system,
    // Motion keeps fades but skips movement, for every animation inside.
    <MotionConfig reducedMotion="user">
      <div
        data-effects={effects ? 'on' : 'off'}
        className="min-h-svh bg-paper font-mono text-sm/[1.55] text-ink"
        // Clicking empty space (not a link, button or window) closes the top
        // window, like clicking outside a dialog.
        onClick={(event) => {
          const target = event.target as HTMLElement
          if (target.matches('main, section, footer, header, li') && !target.closest('[role=dialog]')) dismiss()
        }}
      >
        <title>
          {pageTitle(lost ? 'Not found' : top?.title)}
        </title>

        {/* inert: while a window covers the page, the page behind it can't be
            clicked or reached with Tab.
            On desktop the page is a column at least as tall as
            the window (dvh: the visible height). The header, index and footer
            keep their natural height and <main> takes what's left, so the
            page fits the window. Phones use the small viewport height. */}
        <div inert={!!help || (isPhone && !!active)} className="home-layout flex min-h-svh flex-col desktop:min-h-dvh">
          <header className="flex items-baseline gap-8 phone:flex-wrap phone:justify-between phone:gap-2 phone:px-3 phone:text-[clamp(10px,3.2vw,12px)] border-b border-line px-6 py-3 text-xs tracking-[0.08em]">
            {/* Capitals come from CSS ("uppercase"), not the text itself: some
                screen readers spell out words typed in capitals, letter by letter. */}
            <Link to="/" className="uppercase no-underline">
              {site.name}
            </Link>
            <span className="text-dim uppercase">Software engineer</span>
            <button className="ml-auto text-dim hover:text-ink phone:min-h-8 phone:min-w-8 phone:-my-2" onClick={() => setHelp('keys')} aria-label="Keyboard shortcuts">[?]</button>
            {/* A toggle: aria-pressed tells screen readers whether it's on. */}
            <button
              type="button"
              onClick={toggleEffects}
              aria-pressed={effects}
              aria-keyshortcuts="Escape"
              className="text-dim uppercase hover:text-ink hidden [@media(any-pointer:fine)]:block"
            >
              <span aria-hidden="true">[Esc] </span>Effects{' '}
              <span aria-hidden="true">{effects ? 'on' : 'off'}</span>
            </button>
          </header>

          {/* Intro on the left, rack on the right. Phones use the index below.
              flex-1: take the height the header, index and footer leave.
              The row is at least 22rem (and never shorter than the intro), so
              a very short window scrolls instead of squashing the rack or
              cutting off the text. */}
          <main className="grid flex-1 grid-cols-[minmax(18rem,2fr)_3fr] grid-rows-[minmax(22rem,1fr)] border-b border-line p-0 phone:flex phone:items-center">
            <section className="max-w-[34rem] self-center px-6 py-8 short:py-4 phone:py-3">
              <p className="text-xs text-dim phone:hidden">
                <span aria-hidden="true">// </span>hello.showers.dev
              </p>
              <h1 className="mt-2 mb-4 phone:mt-0 phone:mb-2 text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.15] font-medium tracking-[-0.02em]">
                {site.headline}
              </h1>
              {isPhone ? <p>{site.mobileIntro}</p> : site.intro.map((paragraph) => (
                <p key={paragraph} className="mb-3">
                  {paragraph}
                </p>
              ))}
              {/* Reserve the guide's space with effects off so the intro
                  stays centred. Keep the hidden controls out of Tab order. */}
              {!isPhone && (
                <div className={effects ? undefined : 'invisible'} inert={!effects}>
                  {manual ? showRack : guide}
                </div>
              )}
            </section>

            {effects && !isPhone && !manual && scene}
          </main>

          {/* Keep the index available even when the rack cannot load. */}
          <section className="home-index p-6 short:py-4 phone:py-0" aria-labelledby="index-title">
            <h2 id="index-title" className="phone:sr-only mb-3 short:mb-2 text-[11px] tracking-[0.12em] text-dim uppercase">
              Index
            </h2>
            <div className="index-layout" data-guide-open={guideStage !== null}>
              <ol ref={index} className="rack-index desktop:border-t border-line">
                {sections.map((section, i) => (
                  <li key={section.id}>
                    {/* "group" lets the spans inside react to the link's hover. */}
                    <Link
                      to={`/${section.id}`}
                      aria-current={active?.id === section.id}
                      data-lit={hovered === section.id || active?.id === section.id}
                      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(section.id) }}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(section.id)}
                      onBlur={() => setHovered(null)}
                      className="group grid grid-cols-[4rem_12rem_1fr] items-center desktop:border-b border-line desktop:py-2 short:py-1 no-underline motion-safe:transition-colors duration-150 desktop:data-[lit=true]:bg-ink desktop:data-[lit=true]:text-paper phone:grid-cols-[minmax(0,1fr)_auto] phone:items-stretch"
                    >
                      {isPhone && <MobileUnit kind={section.kind} />}
                      <span className={`${indexDim} phone:hidden`}>{String(i + 1).padStart(2, '0')}</span>
                      <span className="unit-title">
                        <span className="unit-name">
                          {section.title}
                          <span aria-hidden="true" className="desktop:hidden">›</span>
                        </span>
                      </span>
                      <span className={`${indexDim} phone:sr-only`}>{section.note}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              {isPhone && effects && !manual && (nearIndex || requested) && (
                <div className="live-rack">{scene}</div>
              )}
            </div>
          </section>
          {isPhone && effects && (
            <div className="phone-guide px-6">{manual ? showRack : guide}</div>
          )}

          <footer className="px-6 pt-4 pb-8 phone:py-3 phone:border-t phone:border-line short:pt-2 short:pb-4 text-xs text-dim">
            <a href={site.links.blog}>blog</a> / <a href={site.links.github}>github</a> /{' '}
            <a href={site.links.source}>source</a>
          </footer>
        </div>

        <div ref={screen} className="pointer-events-none fixed inset-2" />

        {/* AnimatePresence lets a window play its exit animation before it's
            removed. mode="wait": the old window leaves before the new one comes. */}
        <AnimatePresence mode="wait">
          {active && (
            <Window
              inactive={!!help || (!!item && !frontList)}
              blocked={!!help}
              onActivate={() => { if (item && !isPhone) setRaisedList(routeKey) }}
              onClickItem={() => setRaisedList(null)}
              origin={sections.indexOf(active) - 2}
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
              key={item.article ? item.id : active.id}
              title={item.title}
              path={`/${active.id}/${item.id}`}
              onClose={() => navigate(sectionPath)}
              bounds={screen}
              place={item.article ? 'article' : 'detail'}
              inactive={!!help || frontList}
              blocked={!!help}
              onActivate={() => setRaisedList(null)}
            >
              {item.body()}
            </Window>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {help && (
            <button
              key="dismiss-help"
              tabIndex={-1}
              aria-label="Dismiss overlay"
              className="fixed inset-0 z-30 cursor-default bg-paper/40"
              onClick={() => setHelp(null)}
            />
          )}
          {help && (
            <Window
              key="help"
              title={help === 'console' ? 'hello.showers.dev' : 'Keyboard shortcuts'}
              path=""
              onClose={() => setHelp(null)}
              bounds={screen}
              place="help"
            >
              {help === 'console' ? (
                <Console close={() => setHelp(null)} />
              ) : (
                <>
                  {/* A switch: role="switch" and aria-checked tell screen
                      readers it's on or off. Off, the single keys below
                      do nothing; [?] in the header still opens this list. */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={shortcuts}
                    onClick={() => setShortcuts(!shortcuts)}
                    className="mb-3 hover:text-ink"
                  >
                    <span aria-hidden="true">[{shortcuts ? 'x' : ' '}] </span>Single-key shortcuts{' '}
                    <span aria-hidden="true">{shortcuts ? 'on' : 'off'}</span>
                  </button>
                  <p className={shortcuts ? '' : 'text-dim'}>1–5 · Open a rack unit by its index number</p>
                  <p className={shortcuts ? '' : 'text-dim'}>? · Show or hide these shortcuts</p>
                  <p>↑ ↓ · Move through the index from the home page</p>
                  <p>Enter · Open the selected link</p>
                  <p>Esc · Close the top window or toggle desktop effects</p>
                </>
              )}
            </Window>
          )}
        </AnimatePresence>
        {lost && (
          <p role="status" className="fixed bottom-4 left-4 right-4 w-fit max-w-[90vw] wrap-anywhere z-30 border border-ink bg-panel p-4">
            [404] No device found at {pathname}. <Link to="/">Back to the rack</Link>
          </p>
        )}
      </div>
    </MotionConfig>
  )
}

// Dim text in an index row that brightens with its row (hovered or current).
const indexDim = 'text-dim group-hover:text-inherit group-data-[lit=true]:text-inherit'
