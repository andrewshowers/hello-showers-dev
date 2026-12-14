// PROTOTYPE (redesign, /lab route). A floating window you can drag by its
// title bar and close with × or Esc. The window's URL is /lab/<id>, so the
// back button, refresh and sharing a link all work.

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Section } from './sections'

type Props = {
  section: Section
  onClose: () => void
}

export function LabWindow({ section, onClose }: Props) {
  const ref = useRef<HTMLElement>(null)
  // How far the window has been dragged from where it opened.
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<{ startX: number; startY: number; x: number; y: number } | null>(null)

  // Move keyboard focus into the window when it opens, so Tab continues there.
  // (Lab gives each section's window its own `key`, so switching sections
  // opens a fresh window: focus moves again and the drag offset starts at 0.)
  useEffect(() => {
    ref.current?.focus()
  }, [])

  const onPointerDown = (event: PointerEvent) => {
    if ((event.target as Element).closest('button')) return // the × button isn't a drag handle
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, ...offset }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current) return
    const { startX, startY, x, y } = drag.current
    setOffset({ x: x + event.clientX - startX, y: y + event.clientY - startY })
  }
  const onPointerUp = () => (drag.current = null)

  const titleId = `lab-window-${section.id}`
  return (
    <section
      ref={ref}
      className="lab-window"
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      style={{ translate: `${offset.x}px ${offset.y}px` }}
    >
      <title>{`${section.title} · Lab`}</title>
      <header
        className="lab-window-bar"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <h2 id={titleId}>{section.title.toUpperCase()}</h2>
        <span className="lab-window-path">/{section.id}</span>
        <button type="button" onClick={onClose} aria-label={`Close ${section.title}`}>
          ×
        </button>
      </header>
      <div className="lab-window-body">{section.body()}</div>
    </section>
  )
}
