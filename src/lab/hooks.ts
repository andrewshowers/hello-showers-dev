// PROTOTYPE (redesign, /lab route). Small hooks shared by the lab's components.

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

// Phones: below Tailwind's "md" breakpoint (48rem), where max-md: classes apply.
export const PHONE = '(max-width: 47.99rem)'

// true when the reader asked their system for less motion.
export const usePrefersReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)')
