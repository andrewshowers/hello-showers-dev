import { useEffect, useRef, type ReactNode } from 'react'
import { defaultRack, densities, originalRack, type RackOptions } from './rackOptions'
import type { Section } from './sections'

// "How the rack works": the rack can show each step of how it's drawn, from
// the plain 3D model to the finished ASCII. On phones it also holds the rack
// itself (the preview), so Three.js only loads if someone opens the guide.
const stages = [
  ['3D model', 'Boxes, lights and a camera make the rack. Drag left or right to see the back.'],
  ['Edges', 'The shader looks for sharp changes in brightness. Each cell votes for a vertical, horizontal or diagonal stroke.'],
  ['ASCII', 'Edges keep their strokes. Brightness picks the other characters, from dots to dense symbols.'],
] as const

type GuideProps = {
  // Which step is shown (an index into stages). null: the guide is closed.
  stage: number | null
  select: (n: number | null) => void
  // Phones only: the rack, drawn inside the guide when it opens.
  preview?: ReactNode
  // The rack's look, and how to change it ("Experiment").
  options: RackOptions
  change: (options: RackOptions) => void
}

export function RackGuide({ stage, select, preview, options, change }: GuideProps) {
  const guide = useRef<HTMLDivElement>(null)
  const mobile = preview !== undefined
  const open = stage !== null
  useEffect(() => {
    if (open && mobile) guide.current?.scrollIntoView({ block: 'start' })
  }, [open, mobile])

  return (
    <div ref={guide} className="mt-4 text-xs phone:border-t phone:border-line phone:pt-2">
      <button
        aria-expanded={open}
        aria-controls="rack-guide"
        className="hover:underline phone:min-h-11"
        onClick={() => select(open ? null : mobile ? 2 : 0)}
      >
        [{open ? '−' : '+'}] How the rack works
        {mobile && !open && <span className="text-dim"> · View ASCII rack</span>}
      </button>
      <div id="rack-guide" className={open ? undefined : 'invisible phone:hidden'}>
        {open && preview}
        <div className="my-3 flex flex-wrap gap-1" role="group" aria-label="Rendering stage">
          {stages.map(([name], i) => (
            <button
              key={name}
              aria-pressed={stage === i}
              onClick={() => select(i)}
              className="border border-line px-2 py-1 phone:min-h-11 phone:grow hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="min-h-16 max-w-sm text-dim">{mobile && stage === 0
            ? 'Boxes, lights and a camera make the rack. Swipe left or right to see the back.'
            : stages[stage ?? 0][1]}</p>
        {open && (
          <details className="rack-controls" onToggle={(event) => {
            if (!event.currentTarget.open) return
            select(2)
            if (mobile) event.currentTarget.scrollIntoView({ block: 'nearest' })
          }}>
            <summary className="cursor-pointer py-2 hover:underline">Experiment</summary>
            <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Character density">
              {(Object.keys(densities) as RackOptions['density'][]).map((name) => (
                <button key={name} aria-pressed={options.density === name}
                  onClick={() => { select(2); change({ ...options, density: name }) }}>
                  {name}
                </button>
              ))}
            </div>
            <p className="mt-2 text-dim">
              {densities[options.density]} × {2 * densities[options.density]} px per character
            </p>
            <div className="mt-3 flex items-center gap-1" role="group" aria-label="Joined edges">
              <span className="mr-1">Joined edges</span>
              {(['Off', 'Frame', 'All'] as const).map((edges) => (
                <button
                  key={edges}
                  aria-pressed={options.edges === edges}
                  onClick={() => {
                    if (stage === 0) select(2)
                    change({ ...options, edges })
                  }}
                >
                  {edges}
                </button>
              ))}
            </div>
            <div className="my-2 grid grid-cols-2 gap-x-2">
              {toggles.map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 py-2">
                  <input type="checkbox" checked={options[key]} onChange={() => {
                    if (key === 'extended') select(2)
                    change({ ...options, [key]: !options[key] })
                  }} />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => change(originalRack)}>Original look</button>
              <button onClick={() => change(defaultRack)}>Reset</button>
            </div>
          </details>
        )}
      </div>
    </div>
  )
}

const toggles = [
  ['industrial', 'Industrial frame'],
  ['shadows', 'Shadows'],
  ['extended', 'Extended glyphs'],
  ['cables', 'Patch cables'],
] as const

// A front panel for each index link, without loading WebGL on phones.
const panels = {
  patch: (
    <span className="flex gap-[0.5em]">
      {[1, 2, 3].map((port) => (
        <span key={port} className="border border-dim bg-paper px-[0.3em] py-[0.4em]">:::</span>
      ))}
    </span>
  ),
  switch: '· · · ·   · · · ·\n[][][][]  [][][][]',
  server: (
    <span className="grid grid-cols-3 gap-[0.25em]">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="drive-bay">===</span>
      ))}
    </span>
  ),
  storage: '//// //// ////\n//// //// ////\n//// //// ////',
  blank: <span className="w-[9em] border border-dim bg-paper p-[0.5em]">&gt;_</span>,
}

export function MobileUnit({ kind }: { kind: Section['kind'] }) {
  return (
    <span aria-hidden="true" className="mobile-unit">
      <span className="faceplate" data-kind={kind}>
        {panels[kind]}
        <span className="activity">●</span>
      </span>
    </span>
  )
}
