import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const papers = {
  Terminal: ['#0e0e0d', '#e9e9e6'],
  Blueprint: ['#123872', '#e0f5ff'],
  Receipt: ['#f3f0df', '#25231e'],
}

function download(url: string, file: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = file
  link.click()
}

export type RackFrame = { rows: string[], outline: boolean, angle: number }

type Props = {
  rear: boolean
  capture: () => RackFrame | undefined
  onOpenChange: (open: boolean) => void
}

export function RackPrint({ capture, rear, onOpenChange }: Props) {
  const [print, setPrint] = useState<RackFrame>()
  const [paper, setPaper] = useState<keyof typeof papers>('Terminal')
  const [caption, setCaption] = useState('Hello from the rack')
  const [message, setMessage] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const press = useRef<{ x: number, y: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const rows = print?.rows ?? []
  const columns = Math.max(0, ...rows.map(row => row.length))
  const grid = columns + ' × ' + rows.length
  const text = rows.join('\n')

  useEffect(() => {
    if (!print) return
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const [background, ink] = papers[paper]
    const font = getComputedStyle(ctx.canvas).fontFamily
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 1200, 1500)
    ctx.fillStyle = ink
    const angle = String(print.angle).padStart(3, '0') + '°'
    if (paper === 'Blueprint') {
      ctx.globalAlpha = 0.1
      for (let x = 0; x < 1200; x += 50) ctx.fillRect(x, 0, 1, 1500)
      for (let y = 0; y < 1500; y += 50) ctx.fillRect(0, y, 1200, 1)
      ctx.globalAlpha = 1
    }
    ctx.font = 'bold 32px ' + font
    ctx.textAlign = 'left'
    ctx.fillText('SHOWERS SYSTEMS', 64, 80)
    ctx.font = '24px ' + font
    ctx.fillText('HELLO-01  /  ' + (print.outline ? 'EDGES' : 'ASCII') + '  /  ' + angle, 64, 119)
    ctx.textAlign = 'right'
    // Echo the striped equipment label on the rear of the rack.
    let stripe = 1136
    for (const width of [2, 6, 3, 1, 4, 2, 1, 1, 6, 3, 2, 5, 3, 1, 2, 4]) {
      stripe -= width * 3
      ctx.fillRect(stripe, 55, width * 3, 64)
      stripe -= 6
    }
    for (const y of [156, 1310]) {
      if (paper === 'Receipt') {
        for (let x = 64; x < 1136; x += 24) ctx.fillRect(x, y, 14, 3)
      } else ctx.fillRect(64, y, 1072, 2)
    }
    ctx.fillText(grid + ' CELLS', 1136, 1436)
    ctx.textAlign = 'left'
    ctx.fillText('hello.showers.dev', 64, 1436)
    ctx.font = 'bold 42px ' + font
    ctx.fillText(caption, 64, 1390, 1072)

    // Keep a 1:2 cell even if the visitor's system uses a different font.
    const cell = Math.min(1040 / columns, 535 / print.rows.length)
    ctx.font = (2 * cell) + 'px ' + font
    ctx.save()
    ctx.translate(600 - columns * cell / 2, 735 - print.rows.length * cell)
    // Position each glyph independently. Box drawing characters can come
    // from a fallback font with a different width.
    ctx.textAlign = 'center'
    print.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== ' ') ctx.fillText(row[x], (x + 0.5) * cell, (2 * y + 1.6) * cell, cell)
      }
    })
    ctx.restore()
  }, [print, caption, paper, columns, grid])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Rack copied.')
    } catch {
      setMessage('Clipboard unavailable. Save the text file instead.')
    }
  }

  return <>
    <button ref={trigger} className="rack-print" data-rear={rear} aria-haspopup="dialog"
      aria-label={rear ? 'Print rack · HELLO-01 rear label' : 'Print rack'}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        press.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerMove={event => {
        const start = press.current
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 6) press.current = null
      }}
      onPointerCancel={() => { press.current = null }}
      onClick={event => {
        if (event.detail && !press.current) return
        press.current = null
        setMessage('')
        setPrint(capture())
        onOpenChange(true)
        dialog.current?.showModal()
      }}>
      {rear ? <span className="block bg-ink text-paper px-2 py-1 font-bold">
        <span className="block tracking-widest">HELLO-01</span>
        <span className="block text-[10px]">↑ PRINT RACK</span>
      </span> : <span className="bg-paper px-1">[ print rack ]</span>}
    </button>
    {createPortal(
      <dialog ref={dialog} aria-labelledby="print-title" onKeyDown={event => event.stopPropagation()}
        onClick={event => event.stopPropagation()}
        onClose={() => {
          setPrint(undefined)
          onOpenChange(false)
          trigger.current?.focus({ preventScroll: true })
        }}
        className="m-auto font-mono max-h-[94dvh] overscroll-contain w-[min(94vw,720px)] border border-line bg-panel text-sm text-ink backdrop:bg-black/75">
        <header className="flex items-center justify-between border-b border-line px-4">
          <h2 id="print-title" className="text-xs uppercase tracking-widest">Rack print shop</h2>
          <button className="py-3 hover:underline" onClick={() => dialog.current?.close()}>[ Close ]</button>
        </header>
        {print ? <div className="grid gap-5 p-4 sm:grid-cols-[1.35fr_1fr]">
          <canvas width="1200" height="1500" ref={canvas} aria-label="Postcard preview of the captured rack"
            className="mx-auto w-full max-w-[min(100%,30dvh)] border border-line sm:max-w-full" />
          <div className="flex flex-col gap-3 sm:gap-5 text-xs min-w-0">
            <p className="text-dim">HELLO-01 / {print.angle}° / {print.outline ? 'Edges' : 'ASCII'}</p>
            <fieldset>
              <legend className="mb-2 text-dim">Paper</legend>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(papers) as (keyof typeof papers)[]).map(name =>
                  <button key={name} aria-pressed={paper === name} onClick={() => setPaper(name)}
                    className="border border-field px-2 py-3 hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper">{name}</button>)}
              </div>
            </fieldset>
            <label>Caption
              <input value={caption} maxLength={34} onChange={event => setCaption(event.target.value)}
                className="mt-2 block w-full border border-field bg-paper p-3 text-base mouse:text-sm" />
            </label>
            <button className="bg-ink p-3 font-medium text-paper hover:underline"
              onClick={() => download(canvas.current!.toDataURL(), 'rack.png')}>Save PNG ↓ · 1200 × 1500</button>
            <div className="border-t border-line pt-3 sm:mt-auto">
              <p className="text-dim">Raw text · {grid} cells</p>
              <div className="flex gap-4">
                <button className="py-3 underline" onClick={copy}>Copy art</button>
                <button className="py-3 underline" onClick={() => download('data:text/plain;charset=utf-8,' + encodeURIComponent(text), 'rack.txt')}>Save TXT ↓</button>
              </div>
              <p role="status">{message}</p>
            </div>
          </div>
        </div> : <p className="p-4">Wait for the rack to draw, then try again.</p>}
      </dialog>, document.body)}
  </>
}
