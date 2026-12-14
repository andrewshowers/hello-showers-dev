// PROTOTYPE (redesign, /lab route). A floating window you can drag by its
// title bar and close with × or Esc. The window's URL is /lab/<id>, so the
// back button, refresh and sharing a link all work.
//
// Motion (motion.dev) animates it in and out, and handles the dragging.

import { motion, useDragControls } from 'motion/react'
import { useEffect, useRef, type PointerEvent } from 'react'
import { PHONE, useMediaQuery } from './hooks'
import type { Section } from './sections'

type Props = {
  section: Section
  onClose: () => void
}

export function LabWindow({ section, onClose }: Props) {
  const ref = useRef<HTMLElement>(null)
  // Lets the title bar, and only the title bar, start a drag.
  const dragControls = useDragControls()
  // On phones the window fills the screen, so there's nothing to drag.
  const isPhone = useMediaQuery(PHONE)

  // Move keyboard focus into the window when it opens, so Tab continues there.
  // (Lab gives each section's window its own `key`, so switching sections
  // opens a fresh window: focus moves again and the drag starts from 0.)
  useEffect(() => {
    ref.current?.focus()
  }, [])

  const startDrag = (event: PointerEvent) => {
    if ((event.target as Element).closest('button')) return // the × isn't a handle
    dragControls.start(event)
  }

  const titleId = `lab-window-${section.id}`
  return (
    <motion.section
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="fixed top-[12vh] left-[clamp(1rem,22vw,30rem)] z-10 flex max-h-[76vh] w-[min(36rem,calc(100vw-2rem))] flex-col border border-ink bg-panel shadow-[8px_8px_0_rgb(0_0_0/0.6)] outline-none max-md:inset-0 max-md:max-h-none max-md:w-auto max-md:shadow-none"
      // Fade and rise in, fade and drop out. With reduced motion turned on,
      // MotionConfig (in Lab.tsx) keeps the fade and skips the movement.
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      drag={!isPhone}
      dragControls={dragControls}
      dragListener={false} // don't start a drag from anywhere in the window
      dragMomentum={false} // stop where it's dropped, don't glide on
    >
      <title>{`${section.title} · Lab`}</title>
      <header
        onPointerDown={startDrag}
        className="flex cursor-grab touch-none items-center select-none gap-4 border-b border-ink py-1.5 pr-1.5 pl-3 active:cursor-grabbing max-md:cursor-auto"
      >
        <h2 id={titleId} className="text-xs font-medium tracking-[0.12em]">
          {section.title.toUpperCase()}
        </h2>
        <span className="text-xs text-dim">/{section.id}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${section.title}`}
          className="ml-auto size-7 border border-line text-lg leading-none hover:bg-ink hover:text-panel"
        >
          ×
        </button>
      </header>
      <div className="window-content overflow-auto px-5 pt-4 pb-5">{section.body()}</div>
    </motion.section>
  )
}
