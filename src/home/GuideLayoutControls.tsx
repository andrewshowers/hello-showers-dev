import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

// A local preview. Only changed values override the responsive CSS defaults.
const sliders = [
  { key: 'width', label: 'Window width', min: 768, max: 1800, step: 4, unit: 'px' },
  { key: 'height', label: 'Window height', min: 60, max: 96, step: 1, unit: 'vh' },
  { key: 'article', label: 'Max text width', min: 480, max: 1200, step: 4, unit: 'px' },
  { key: 'font', label: 'Body size', min: 14, max: 26, step: 1, unit: 'px' },
  { key: 'leading', label: 'Line height', min: 1.3, max: 2.1, step: .05, unit: '' },
  { key: 'sidebar', label: 'Sidebar width', min: 176, max: 320, step: 4, unit: 'px' },
]

type Overrides = Record<string, string>
type Props = { panel: RefObject<HTMLElement | null>; expanded: boolean }

export default function GuideLayoutControls({ panel, expanded }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const controls = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(false)
  const [settings, setSettings] = useState<{ normal: Overrides; expanded: Overrides }>({ normal: {}, expanded: {} })
  const [values, setValues] = useState<Record<string, number>>({})
  const [measure, setMeasure] = useState('')
  const mode = expanded ? 'expanded' : 'normal'
  const overrides = settings[mode]

  function change(key: string, value: string) {
    setSettings({ ...settings, [mode]: { ...overrides, [key]: value } })
  }

  useLayoutEffect(() => {
    if (open) controls.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [open])

  useLayoutEffect(() => {
    const frame = panel.current!
    for (const [key, value] of Object.entries(overrides)) {
      frame.style.setProperty('--guide-' + key, value)
    }
    return () => {
      for (const key of Object.keys(overrides)) frame.style.removeProperty('--guide-' + key)
    }
  }, [overrides, panel])

  useLayoutEffect(() => {
    if (!open) return
    const frame = panel.current!
    const canvas = document.createElement('canvas').getContext('2d')!
    function update() {
      const css = getComputedStyle(frame)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const next: Record<string, number> = {}
      for (const { key } of sliders) {
        const raw = css.getPropertyValue('--guide-' + key).trim()
        next[key] = parseFloat(raw) * (raw.endsWith('rem') ? rem : 1)
      }
      next.center = Number(css.getPropertyValue('--guide-center'))
      setValues(next)

      const article = frame.querySelector('article')
      if (!article) return
      const style = getComputedStyle(article)
      const width = article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      canvas.font = style.fontSize + ' ' + style.fontFamily
      const count = Math.round(width / canvas.measureText('0').width)
      setMeasure(Math.round(width) + 'px · ~' + count + ' characters/line')
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('keydown', escape, true)
    }
  }, [open, panel, expanded, overrides])

  return (
    <>
      <button type="button" ref={trigger} aria-expanded={open} aria-controls={open ? 'guide-layout' : undefined}
        onClick={() => setOpen(!open)}
        className="min-h-8 shrink-0 border border-line px-2 text-xs hover:border-ink aria-expanded:bg-ink aria-expanded:text-paper">
        Layout
      </button>
      {open && createPortal(
        <aside ref={controls} id="guide-layout" aria-label="Guide layout" onPointerDown={event => event.stopPropagation()}
          onDoubleClick={event => event.stopPropagation()}
          className={`fixed bottom-4 z-30 max-h-[calc(100dvh-6rem)] w-72 overflow-auto border border-dim bg-panel p-4 font-mono text-xs text-ink shadow-xl ${left ? 'left-4' : 'right-4'}`}>
          <div className="flex items-center gap-3 border-b border-line pb-2">
            <strong className="mr-auto uppercase tracking-widest">{expanded ? 'Fullscreen' : 'Window'}</strong>
            <button type="button" className="min-h-8 underline" onClick={() => setLeft(!left)}>
              {left ? 'Move right' : 'Move left'}
            </button>
            <button type="button" aria-label="Close layout controls" className="size-8 shrink-0 border border-line text-lg"
              onClick={() => { setOpen(false); trigger.current?.focus() }}>×</button>
          </div>
          <output className="my-4 block bg-paper p-2 text-center">{measure}</output>
          {sliders.map(({ key, label, min, max, step, unit }) => {
            if (expanded && (key === 'width' || key === 'height')) return null
            const value = values[key] ?? min
            return (
              <label key={key} className="mb-3 block">
                <span className="mb-1 flex justify-between">{label}<span aria-hidden="true" className="text-dim">{value}{unit}</span></span>
                <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={value + unit}
                  className="block h-5 w-full cursor-pointer accent-ink" onChange={event => change(key, event.target.value + unit)} />
              </label>
            )
          })}
          <label className="flex min-h-10 items-center justify-between">Center
            <select value={values.center ?? 0} onChange={event => change('center', event.target.value)}
              className="h-9 border border-line bg-paper px-2">
              <option value="0">Whole layout</option>
              <option value="1">Article only</option>
            </select>
          </label>
          <button type="button" className="mt-4 min-h-9 w-full border border-dim hover:bg-ink hover:text-paper"
            onClick={() => setSettings({ ...settings, [mode]: {} })}>Reset this layout</button>
        </aside>, document.body,
      )}
    </>
  )
}
