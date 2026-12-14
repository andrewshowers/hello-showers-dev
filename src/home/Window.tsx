// A floating window you can drag by its title bar and close with × or Esc.
// Every window has its own URL (/projects, /projects/homelab), so the back
// button, refresh and sharing a link all work.
//
// Motion (motion.dev) animates it in and out, and handles the dragging.

import { motion, useDragControls } from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { PHONE, useMediaQuery } from './hooks'

type Props = {
  title: string
  // Shown in the title bar, e.g. "/projects/homelab".
  path: string
  onClose: () => void
  // An element covering the screen: the window can't be dragged past its edges.
  bounds: RefObject<HTMLElement | null>
  // "detail" windows (a project, opened from the Projects window) open a
  // little to the right and lower, so the window they came from still shows.
  place?: 'main' | 'detail'
  children: ReactNode
}

// Where each kind of window opens. min() keeps a detail window on screen
// when the browser is narrow.
const placement = {
  main: 'top-[12vh] left-[clamp(1rem,22vw,30rem)] w-[min(36rem,calc(100vw-2rem))]',
  detail:
    'top-[calc(12vh+4rem)] left-[min(calc(clamp(1rem,22vw,30rem)+28rem),calc(100vw-31rem))] z-20 w-[min(30rem,calc(100vw-2rem))]',
}

export function Window({ title, path, onClose, bounds, place = 'main', children }: Props) {
  const ref = useRef<HTMLElement>(null)
  // Lets the title bar, and only the title bar, start a drag.
  const dragControls = useDragControls()
  // On phones the window fills the screen, so there's nothing to drag.
  const isPhone = useMediaQuery(PHONE)

  // Move keyboard focus into the window when it opens, so Tab continues there.
  // (Each window has its own `key` in Home.tsx, so a different section or item
  // opens a fresh window: focus moves again and the drag starts from 0.)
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
    ref.current?.focus()
    return () => {
      const lost = document.activeElement === document.body
      if (lost && opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [opener])

  const startDrag = (event: PointerEvent) => {
    if ((event.target as Element).closest('button')) return // the × isn't a handle
    dragControls.start(event)
  }

  const titleId = `window${path.replaceAll('/', '-')}`
  return (
    <motion.section
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={`fixed z-10 flex max-h-[76vh] flex-col border border-ink bg-panel shadow-[8px_8px_0_rgb(0_0_0/0.6)] outline-none max-md:inset-0 max-md:max-h-none max-md:w-auto max-md:shadow-none ${placement[place]}`}
      // Fade and rise in, fade and drop out. With reduced motion turned on,
      // MotionConfig (in Home.tsx) keeps the fade and skips the movement.
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      drag={!isPhone}
      dragControls={dragControls}
      dragListener={false} // don't start a drag from anywhere in the window
      dragMomentum={false} // stop where it's dropped, don't glide on
      dragConstraints={bounds} // stay inside the screen...
      dragElastic={0} // ...with no stretching past the edge
    >
      <header
        onPointerDown={startDrag}
        className="flex cursor-grab touch-none items-center gap-4 border-b border-ink py-1.5 pr-1.5 pl-3 select-none active:cursor-grabbing max-md:cursor-auto"
      >
        <h2 id={titleId} className="text-xs font-medium tracking-[0.12em] uppercase">
          {title}
        </h2>
        <span className="truncate text-xs text-dim">{path}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="ml-auto size-7 shrink-0 border border-line text-lg leading-none hover:bg-ink hover:text-panel"
        >
          ×
        </button>
      </header>
      <div className="window-content overflow-auto px-5 pt-4 pb-5">{children}</div>
    </motion.section>
  )
}
