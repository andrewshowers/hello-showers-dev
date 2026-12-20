// Small hooks shared by the home page's components.

import { useEffect, useState } from 'react'

// true while the CSS media query matches, e.g. '(max-width: 47.99rem)'.
// Updates live: rotate a phone or resize the window and it changes.
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setMatches(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [query])
  return matches
}

// Match the phone variant in index.css, including short landscape screens.
export const PHONE = '(width < 48rem) or ((width < 64rem) and (height < 32rem) and (not (any-pointer: fine)))'

// true when the reader asked their system for less motion.
export const usePrefersReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')

// Whether the single-key shortcuts (1-5, ? and typing "help") are on.
// Visitors can turn them off in the Keyboard shortcuts window, for example
// if they use speech input or press keys by accident (WCAG 2.1.4). The choice
// is kept in localStorage. If storage is blocked they start on, and the
// switch still works until the page is reloaded.
const SHORTCUTS_KEY = 'single-key-shortcuts'
export function useShortcutsSetting() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(SHORTCUTS_KEY) !== 'off'
    } catch {
      return true
    }
  })
  const change = (next: boolean) => {
    setOn(next)
    try {
      if (next) localStorage.removeItem(SHORTCUTS_KEY)
      else localStorage.setItem(SHORTCUTS_KEY, 'off')
    } catch {
      // Storage is optional.
    }
  }
  return [on, change] as const
}
