// A floating window you can drag by its title bar and close with × or Esc.
// Every window has its own URL (/projects, /projects/homelab), so the back
// button, refresh and sharing a link all work.
//
// Motion (motion.dev) animates it in and out, and handles the dragging.

import { animate, motion, useReducedMotion, useDragControls, useMotionValue } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { PHONE, useMediaQuery } from './hooks'
import { guideId } from './guidePreview'
import './workflowLayout.css'

const LayoutControls = import.meta.env.DEV ? lazy(() => import('./GuideLayoutControls')) : null

type Props = {
  title: string
  // Shown in the title bar, e.g. "/projects/homelab".
  path: string
  onClose: () => void
  // An element covering the screen: the window can't be dragged past its edges.
  bounds: RefObject<HTMLElement | null>
  // "detail" windows (a project, opened from the Projects window) open a
  // little to the right and lower, so the window they came from still shows.
  // Articles get a wider, centered reading window.
  // "help" is the small shortcuts or console window, centred on top.
  place?: 'main' | 'detail' | 'article' | 'help'
  // Behind the other open window: drawn lower, with a dim border.
  inactive?: boolean
  // Covered by the help window: can't be clicked or reached with Tab.
  blocked?: boolean
  // Called when the window is clicked or focused, to bring it to the front.
  onActivate?: () => void
  // Called when a link inside is clicked (Home.tsx then shows the new item
  // window in front).
  onClickItem?: () => void
  // Which rack unit it opened from, counted from the middle (-2 to 2). The
  // open animation grows from that unit's height, so it seems to come out
  // of the rack.
  origin?: number
  children: ReactNode
}

// Where each kind of window opens. min() keeps a detail window on screen
// when the browser is narrow.
const placement = {
  article: 'md:top-[6vh] md:left-[max(1rem,calc(50vw-31rem))] md:w-[min(62rem,calc(100vw-2rem))] md:h-[88vh] md:max-h-[88vh]!',
  help: 'top-[18vh] left-[max(1rem,calc(50vw-15rem))] w-[min(30rem,calc(100vw-2rem))]',
  main: 'top-[12vh] left-[clamp(1rem,22vw,30rem)] w-[min(36rem,calc(100vw-2rem))]',
  projects: 'top-[12vh] left-[max(1rem,calc(50vw-33.5rem))] w-[min(36rem,calc(100vw-2rem))]',
  detail: 'top-[calc(12vh+4rem)] left-[min(calc(50vw+3.5rem),calc(100vw-31rem))] w-[min(30rem,calc(100vw-2rem))]',
}

// Where each window was dragged to, so it opens there again. Kept only until
// the page reloads. A resize or a longer window may leave less room.
const positions = new Map<string, { x: number; y: number }>()

export function Window({
  title, path, onClose, bounds, place = 'main', inactive, blocked, onActivate, onClickItem, origin = 0, children,
}: Props) {
  const ref = useRef<HTMLElement>(null)
  const swipe = useRef<number | null>(null)
  // Lets the title bar, and only the title bar, start a drag.
  const dragControls = useDragControls()
  // On phones the window fills the screen, so there's nothing to drag.
  const isPhone = useMediaQuery(PHONE)

  // Maximized: fills the screen (double-click the title bar, or □).
  const [expanded, setExpanded] = useState(false)
  const maximized = expanded && !isPhone
  const workflow = path === '/projects/' + guideId
  const reduced = useReducedMotion()
  const positionKey = place === 'detail' ? 'detail' : path
  const x = useMotionValue(isPhone ? 0 : positions.get(positionKey)?.x ?? 0)
  const y = useMotionValue(isPhone ? 0 : positions.get(positionKey)?.y ?? 0)
  const layout = maximized
    ? 'inset-2 max-h-none!'
    : workflow ? 'md:max-h-none!' : placement[path === '/projects' ? 'projects' : place]
  // Stacking order: help on top, then the active window, then the other.
  const layer = place === 'help' ? 40 : inactive ? 10 : 20
  // "Copy link" says "Copied" for two seconds afterwards.
  const [copiedPath, setCopiedPath] = useState<string | null>(null)
  useEffect(() => {
    if (!copiedPath) return
    const timer = setTimeout(() => setCopiedPath(null), 2000)
    return () => clearTimeout(timer)
  }, [copiedPath])

  // Copy this window's full URL. If the browser won't allow it, show the
  // URL in a box to copy by hand.
  const copyLink = async () => {
    const url = new URL(path, location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setCopiedPath(path)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  // Keep the window on screen when it or the browser changes size, by
  // pulling its drag offset back inside the edges.
  useEffect(() => {
    const panel = ref.current!
    const constrain = () => {
      if (maximized || swipe.current !== null) return
      const left = panel.offsetLeft
      const top = panel.offsetTop
      x.set(isPhone ? 0 : Math.max(8 - left, Math.min(x.get(), innerWidth - left - panel.offsetWidth - 8)))
      y.set(isPhone ? 0 : Math.max(8 - top, Math.min(y.get(), innerHeight - top - panel.offsetHeight - 8)))
    }
    const sizes = new ResizeObserver(constrain)
    sizes.observe(panel)
    window.addEventListener('resize', constrain)
    return () => {
      sizes.disconnect()
      window.removeEventListener('resize', constrain)
    }
  }, [isPhone, maximized, x, y])

  // Move keyboard focus into the window when it opens, so Tab continues there.
  // Project details share a frame so their position survives a content change.
  //
  // When it closes, give focus back to whatever had it before (usually the
  // link that opened it), so keyboard users carry on where they were instead
  // of starting again from the top of the page.
  //
  // The opener is noted once, when the window first renders: by the time an
  // effect runs, focus may already be in the window. (useState's starting
  // value is worked out only once, then kept.)
  const [opener] = useState(() => document.activeElement)
  useEffect(() => {
    const panel = ref.current
    const command = panel?.querySelector<HTMLInputElement>('input[name=command]')
    ;(command ?? panel)?.focus({ preventScroll: true })
    return () => {
      const lost = document.activeElement === document.body
      if (lost && opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [opener])

  // Swipes start on the title bar so scrolling long articles stays native.
  const finishSwipe = (event: PointerEvent) => {
    if (!event.isPrimary || swipe.current === null) return
    const distance = event.clientY - swipe.current
    swipe.current = null
    if (event.type === 'pointerup' && distance >= 80) onClose()
    else animate(y, 0, { duration: reduced ? 0 : 0.16 })
  }

  const startDrag = (event: PointerEvent) => {
    if ((event.target as Element).closest('button')) return // the × isn't a handle
    if (isPhone && event.isPrimary) {
      swipe.current = event.clientY
      event.currentTarget.setPointerCapture(event.pointerId)
    } else if (!isPhone && !maximized) dragControls.start(event)
  }

  const titleId = `window${path.replaceAll('/', '-')}`
  return (
    <motion.section
      ref={ref}
      role="dialog"
      data-workflow-window={workflow ? (maximized ? 'expanded' : 'normal') : undefined}
      inert={blocked || (isPhone && inactive)}
      aria-modal={isPhone || place === 'help' || undefined}
      onPointerDownCapture={onActivate}
      onFocusCapture={onActivate}
      onClick={(event) => {
        if ((event.target as Element).closest('a')) onClickItem?.()
      }}
      aria-labelledby={titleId}
      tabIndex={-1}
      style={{ x: maximized ? 0 : x, y: maximized ? 0 : y, zIndex: layer, transformOrigin: isPhone ? 'center' : `100% ${50 + origin * 22}%` }}
      onDragEnd={() => positions.set(positionKey, { x: x.get(), y: y.get() })}
      className={`fixed flex max-h-[76vh] flex-col border ${inactive ? 'border-line' : 'border-ink'} bg-panel shadow-[8px_8px_0_rgb(0_0_0/0.6)] outline-none max-md:inset-0 max-md:max-h-none max-md:w-auto max-md:shadow-none ${layout}`}
      // Fade out in place, even after dragging. With reduced motion turned on,
      // MotionConfig (in Home.tsx) keeps the fade and skips the movement.
      initial={{ opacity: 0, scale: isPhone ? 1 : 0.965 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      drag={!isPhone && !maximized}
      dragControls={dragControls}
      dragListener={false} // don't start a drag from anywhere in the window
      dragMomentum={false} // stop where it's dropped, don't glide on
      dragConstraints={bounds} // stay inside the screen...
      dragElastic={0} // ...with no stretching past the edge
    >
      <header
        onPointerDown={startDrag}
        onPointerMove={(event) => {
          if (event.isPrimary && swipe.current !== null && !reduced) y.set(Math.max(0, event.clientY - swipe.current))
        }}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onDoubleClick={(event) => {
          if (!isPhone && !(event.target as Element).closest('button')) setExpanded(!expanded)
        }}
        className="flex shrink-0 cursor-grab touch-none items-center gap-3 max-md:gap-2 border-b border-inherit py-1.5 pr-1.5 pl-3 select-none active:cursor-grabbing max-md:cursor-auto"
      >
        <span aria-hidden="true" className="absolute top-1 left-1/2 h-0.5 w-9 -translate-x-1/2 bg-dim md:hidden" />
        <h2 id={titleId} className="mr-auto min-w-0 truncate text-xs font-medium tracking-[0.12em] uppercase md:max-w-1/2 md:shrink-0">
          {title}
        </h2>
        <span className="truncate text-xs text-dim max-md:hidden">{path}</span>
        {path && (
          <button
            className="ml-auto min-h-8 shrink-0 text-xs text-dim hover:text-ink"
            onClick={copyLink}
            aria-live="polite"
          >
            {copiedPath === path ? 'Copied' : 'Copy link'}
          </button>
        )}
        {LayoutControls && workflow && !isPhone && (
          <Suspense fallback={null}>
            <LayoutControls panel={ref} expanded={maximized} />
          </Suspense>
        )}
        {!isPhone && (
          <button
            type="button"
            aria-label={`${maximized ? 'Restore' : 'Maximize'} ${title}`}
            onClick={() => setExpanded(!expanded)}
            className="size-7 shrink-0 border border-line hover:bg-ink hover:text-panel"
          >
            {maximized ? '❐' : '□'}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="max-md:size-9 size-7 shrink-0 border border-line text-lg leading-none hover:bg-ink hover:text-panel"
        >
          ×
        </button>
      </header>
      <div
        key={path}
        role="region"
        data-expanded={maximized || undefined}
        aria-labelledby={titleId}
        tabIndex={0}
        className={`window-content overflow-auto overscroll-contain focus-visible:outline-offset-[-3px] ${
          place === 'article' ? 'scroll-pt-16 md:scroll-pt-8' : 'px-5 pt-4 pb-5'
        }`}
      >
        <motion.div
          className={maximized && place !== 'article' ? 'mx-auto max-w-3xl' : undefined}
          initial={place === 'detail' ? { opacity: 0, y: 4 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
        >
          {children}
        </motion.div>
      </div>
    </motion.section>
  )
}
