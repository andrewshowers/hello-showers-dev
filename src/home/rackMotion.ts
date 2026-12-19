// All angles are in radians. Keep the angle continuous across whole turns,
// so grabbing it again or crossing the back never reverses the direction.
const HOME = -0.3
const quarter = Math.PI / 2
const shortest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

const ease = (t: number) => t * t * (3 - 2 * t)

// Each drawer starts and stops gently. If the visitor changes sections
// mid-slide, begin the new movement from the current extension.
export function drawerMotion(reduced: boolean) {
  let extension = 0
  let from = 0
  let target = 0
  let start = 0
  let duration = 0
  return (open: boolean, now: number) => {
    const next = open ? 1 : 0
    if (reduced) return next
    if (next !== target) {
      from = extension
      target = next
      start = now
      duration = (open ? 560 : 420) * Math.sqrt(Math.abs(target - from))
    }
    if (now - start >= duration) extension = target
    else extension = from + (target - from) * ease((now - start) / duration)
    return extension
  }
}

export function rackMotion(reduced: boolean, open: boolean) {
  let yaw = reduced || open ? HOME : -0.68
  let tween: { from: number, to: number, start: number, duration: number } | null = null
  let lastInput = 0
  let lastSample = 0
  let speed = 0
  let coastMs = 130
  let holding = false
  let returning = false
  let idleReturn = false
  let explored = false

  function turn(to: number, duration: number, now: number) {
    speed = 0
    tween = reduced || Math.abs(yaw - to) < 0.001 ? null : { from: yaw, to, start: now, duration }
    if (!tween) yaw = to
  }

  function home(now: number, duration: number, idle = false) {
    idleReturn = idle
    returning = true
    holding = false
    turn(yaw + shortest(HOME - yaw), duration, now)
  }

  function touch(now: number) {
    lastInput = now
    if (idleReturn && tween) {
      tween = null
      returning = idleReturn = false
    }
  }

  // Start the entrance on the first rendered frame, after the font loads.
  let entering = yaw !== HOME
  return {
    get yaw() { return yaw },
    get explored() { return explored },
    get away() { return explored && Math.abs(shortest(yaw - HOME)) > 0.035 },
    touch,
    home,
    step(direction: number, now: number) {
      entering = false
      explored = true
      touch(now)
      returning = idleReturn = false
      // Repeated presses can queue quarter turns while the rack is moving.
      const base = tween?.to ?? yaw
      turn((Math.round(base / quarter) + direction) * quarter, 480, now)
    },
    grab(now: number) {
      entering = false
      touch(now)
      returning = idleReturn = false
      tween = null
      speed = 0
      holding = true
      lastSample = now
    },
    drag(angle: number, now: number) {
      explored = true
      const elapsed = Math.max(8, now - lastSample)
      speed = 0.35 * speed + 0.65 * (angle - yaw) / elapsed
      lastSample = lastInput = now
      yaw = angle
    },
    release(now: number, dragged: boolean) {
      holding = false
      lastInput = now
      if (!dragged || reduced) {
        speed = 0
        return
      }
      // A pause before letting go means "leave it here". Only a slow
      // release within five degrees of a square view gets a detent.
      const velocity = speed * Math.max(0, 1 - (now - lastSample) / 85)
      const square = Math.round(yaw / quarter) * quarter
      if (Math.abs(velocity) < 0.0008 && Math.abs(square - yaw) < 0.087) {
        turn(square, 210, now)
      } else {
        // Keep slow releases precise. A quick flick gets both a higher
        // speed limit and a longer glide, up to about 105 degrees in all.
        speed = Math.max(-0.008, Math.min(0.008, velocity))
        const flick = Math.max(0, Math.min(1, (Math.abs(speed) - 0.001) / 0.004))
        coastMs = 130 + 100 * flick
      }
    },
    // Return true only while another animation frame is needed.
    tick(now: number, dt: number, active: boolean) {
      if (entering) {
        entering = false
        home(now, 1050)
      }
      if (active && (!returning || idleReturn)) {
        // Allow more time for the long turn from the back via the index.
        const distance = Math.abs(shortest(HOME - yaw))
        home(now, 850 + 450 * distance / Math.PI)
      }
      if (holding) return false
      if (!active && !reduced && !returning && now - lastInput >= 12000) home(now, 2400, true)
      if (tween) {
        const t = Math.max(0, Math.min(1, (now - tween.start) / tween.duration))
        yaw = tween.from + (tween.to - tween.from) * ease(t)
        if (t === 1) tween = null
      } else if (Math.abs(speed) > 0.00003) {
        const friction = Math.exp(-dt / coastMs)
        yaw += speed * coastMs * (1 - friction)
        speed *= friction
        return true
      }
      return !!tween
    },
  }
}
