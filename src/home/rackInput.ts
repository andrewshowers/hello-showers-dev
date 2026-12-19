import type { rackMotion } from './rackMotion'

type Options = {
  motion: ReturnType<typeof rackMotion>
  active: () => boolean
  wake: () => void
  pick: (x: number, y: number) => string | null
  hover: (id: string | null) => void
  select: (id: string | null) => void
  light: (x: number, y: number) => void
}

// Only the canvas can start a drag. Labels and the controls above it keep
// their native link/button behaviour, including keyboard activation.
export function rackInput(canvas: HTMLCanvasElement, options: Options) {
  const { motion, active, wake, pick, hover, select, light } = options
  let press: { id: number, x: number, y: number, yaw: number } | null = null
  let dragged = false
  let point: { x: number, y: number } | null = null
  const controller = new AbortController()
  const listeners = { signal: controller.signal }

  function refresh() {
    if (!point || press) return
    const id = pick(point.x, point.y)
    hover(id)
    canvas.style.cursor = id ? 'pointer' : active() ? 'default' : 'grab'
  }

  function clear() {
    point = null
    hover(null)
    light(0, 0)
    wake()
  }

  function cancel() {
    if (press) {
      press = null
      dragged = true
      motion.release(performance.now(), false)
    }
    canvas.style.cursor = 'grab'
    clear()
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    dragged = false
    if (active()) return
    motion.grab(performance.now())
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: motion.yaw }
    canvas.setPointerCapture(event.pointerId)
  }, listeners)

  canvas.addEventListener('pointermove', event => {
    if (!event.isPrimary) return
    const now = performance.now()
    const rect = canvas.getBoundingClientRect()
    const x = 2 * (event.clientX - rect.left) / rect.width - 1
    const y = 1 - 2 * (event.clientY - rect.top) / rect.height
    if (!active()) motion.touch(now)
    if (event.pointerType === 'mouse') {
      point = { x, y }
      light(x, y)
    }
    if (press && press.id === event.pointerId) {
      const dx = event.clientX - press.x
      const dy = event.clientY - press.y
      if (!dragged && Math.hypot(dx, dy) < 6) return
      dragged = true
      hover(null)
      canvas.style.cursor = 'grabbing'
      if (!active()) motion.drag(press.yaw + dx * Math.PI / rect.width, now)
    } else refresh()
    wake()
  }, listeners)

  canvas.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return
    press = null
    motion.release(performance.now(), dragged)
    canvas.style.cursor = 'grab'
    refresh()
    wake()
  }, listeners)

  canvas.addEventListener('click', event => {
    if (dragged) return
    const rect = canvas.getBoundingClientRect()
    select(pick(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height))
  }, listeners)

  canvas.addEventListener('pointerleave', () => { if (!press) clear() }, listeners)
  canvas.addEventListener('pointercancel', cancel, listeners)
  canvas.addEventListener('lostpointercapture', () => { if (press) cancel() }, listeners)
  window.addEventListener('blur', cancel, listeners)
  return { refresh, dispose: () => controller.abort() }
}
