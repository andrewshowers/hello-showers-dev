import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const papers = {
  Terminal: ['#0e0e0d', '#e9e9e6'],
  Blueprint: ['#123872', '#e0f5ff'],
  Thermal: ['#ffffff', '#090909'],
  Receipt: ['#f3f0df', '#25231e'],
}

// Code 39 for *HELLO-01*. A set bit marks a wide bar or space.
// The asterisks are start/stop symbols. Leave white space on both ends.
function assetBarcode(ctx: CanvasRenderingContext2D) {
  const symbols = [0x094, 0x10c, 0x118, 0x043, 0x043, 0x112, 0x085, 0x034, 0x121, 0x094]
  let x = 450
  for (const symbol of symbols) {
    for (let bit = 8; bit >= 0; bit--) {
      const width = symbol & (1 << bit) ? 12 : 4
      if (bit % 2 === 0) ctx.fillRect(x, 1330, width, 90)
      x += width
    }
    x += 4
  }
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
  wake: () => void
  onUnlock: () => void
  capture: () => RackFrame | undefined
  onOpenChange: (open: boolean) => void
}

const unlockKey = 'rack-print-unlocked'

function hasUnlocked() {
  try {
    return localStorage.getItem(unlockKey) === 'yes'
  } catch {
    return false
  }
}

export function RackPrint({ capture, rear, wake, onUnlock, onOpenChange }: Props) {
  const [print, setPrint] = useState<RackFrame>()
  const [paper, setPaper] = useState<keyof typeof papers>('Terminal')
  const [caption, setCaption] = useState('Hello from the rack')
  const [message, setMessage] = useState('')
  const [unlocked, setUnlocked] = useState(hasUnlocked)
  const [showNotice, setShowNotice] = useState(false)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const press = useRef<{ x: number, y: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const rows = print?.rows ?? []
  const columns = Math.max(0, ...rows.map(row => row.length))
  const grid = columns + ' × ' + rows.length
  const text = rows.join('\n')

  useEffect(() => {
    if (!showNotice) return
    const timer = window.setTimeout(() => setShowNotice(false), 5000)
    return () => window.clearTimeout(timer)
  }, [showNotice])

  function openShop(button: HTMLButtonElement) {
    trigger.current = button
    setShowNotice(false)
    setMessage('')
    setPrint(capture())
    onOpenChange(true)
    dialog.current?.showModal()
  }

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
    const thermal = paper === 'Thermal'
    if (thermal) {
      ctx.textAlign = 'left'
      ctx.fillRect(48, 48, 1104, 88)
      ctx.fillStyle = background
      ctx.font = 'bold 48px ' + font
      ctx.fillText('SHOWERS SYSTEMS', 72, 108)
      ctx.textAlign = 'right'
      ctx.fillText('RACK / 01', 1128, 108)
      ctx.fillStyle = ink
      ctx.font = 'bold 28px ' + font
      ctx.fillText(grid + ' CELLS', 1148, 184)
      ctx.textAlign = 'left'
      ctx.fillText('ASSET  HELLO-01   /   ' + (print.outline ? 'EDGES' : 'ASCII') + '   /   ' + angle, 52, 184)
      for (const y of [212, 1200, 1294]) ctx.fillRect(48, y, 1104, 5)
      ctx.font = 'bold 44px ' + font
      ctx.fillText(caption, 52, 1265, 1096)
      ctx.font = 'bold 30px ' + font
      ctx.fillText('PSU 02', 52, 1368)
      ctx.font = '26px ' + font
      ctx.fillText('hello.showers.dev', 52, 1416)
      assetBarcode(ctx)
      ctx.textAlign = 'center'
      ctx.fillText('HELLO-01', 768, 1456)
    } else {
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
    }

    // Keep a 1:2 cell even if the visitor's system uses a different font.
    const cell = Math.min(1040 / columns, (thermal ? 470 : 535) / print.rows.length)
    ctx.font = (thermal ? 'bold ' : '') + (2 * cell) + 'px ' + font
    ctx.save()
    // Simulate ink spread on thermal stock, including thin box-drawing glyphs.
    ctx.strokeStyle = ink
    ctx.lineWidth = cell * 0.085
    ctx.translate(600 - columns * cell / 2, (thermal ? 706 : 735) - print.rows.length * cell)
    // Position each glyph independently. Box drawing characters can come
    // from a fallback font with a different width.
    ctx.textAlign = 'center'
    print.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ' ') continue
        const cx = (x + 0.5) * cell
        const baseline = (2 * y + 1.6) * cell
        ctx.fillText(row[x], cx, baseline, cell)
        if (thermal) ctx.strokeText(row[x], cx, baseline, cell)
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
    {rear && <button className="rack-print rack-psu" aria-haspopup={unlocked ? 'dialog' : undefined}
      aria-label={unlocked ? 'Open print shop · HELLO-01 rear power supply' : 'Inspect HELLO-01 rear power supply'}
      onPointerEnter={wake} onPointerLeave={wake} onFocus={wake} onBlur={wake}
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
        if (unlocked) return openShop(event.currentTarget)
        onUnlock()
        setUnlocked(true)
        setShowNotice(true)
        try {
          localStorage.setItem(unlockKey, 'yes')
        } catch {
          // The shop still works when storage is blocked.
        }
      }}>
      <span className="rack-focus absolute inset-0" aria-hidden="true" />
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 bg-paper whitespace-nowrap px-1 text-[10px] text-ink">
        {unlocked ? 'PRINT' : 'PSU 02'}
      </span>
    </button>}
    {unlocked && <button className="rack-print rack-print-open" aria-haspopup="dialog"
      aria-label="Print rack" onClick={event => openShop(event.currentTarget)}>
      <span className={showNotice ? 'bg-ink text-paper px-1' : 'bg-paper px-1'}>[ print ↗ ]</span>
    </button>}
    {showNotice && <p role="status" className="absolute top-11 right-3 pointer-events-none bg-panel border border-line p-2 text-right text-[11px]">
      Print shop unlocked<br />
      <span className="text-dim">Rotate, then print.</span>
    </p>}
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
        {print ? <div className="grid gap-3 p-3 sm:gap-5 sm:p-4 sm:grid-cols-[1.35fr_1fr]">
          <canvas width="1200" height="1500" ref={canvas} aria-label="Postcard preview of the captured rack"
            className="mx-auto w-full max-w-[min(100%,24dvh)] border border-line sm:max-w-full" />
          <div className="flex flex-col gap-3 sm:gap-5 text-xs min-w-0">
            <div className="border border-field bg-paper p-2 sm:p-3">
              <div className="flex justify-between uppercase tracking-widest text-[11px]">
                <span>Print spooler</span>
                <span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-ink" />Ready</span>
              </div>
              <p className="mt-1 border-t border-line pt-1 sm:mt-2 sm:pt-2 text-dim">HELLO-01 / {print.angle}° / {print.outline ? 'Edges' : 'ASCII'}</p>
              <p className="text-dim">{paper} / 1200 × 1500 px</p>
            </div>
            <fieldset>
              <legend className="mb-2 text-dim">Paper</legend>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(papers) as (keyof typeof papers)[]).map(name =>
                  <button key={name} aria-pressed={paper === name} onClick={() => setPaper(name)}
                    className="border border-field px-2 py-3 hover:border-ink aria-pressed:bg-ink aria-pressed:text-paper">{name}</button>)}
              </div>
            </fieldset>
            <label>Caption
              <input value={caption} maxLength={34} onChange={event => setCaption(event.target.value)}
                className="mt-2 block w-full border border-field bg-paper p-2 sm:p-3 text-base mouse:text-sm" />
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
