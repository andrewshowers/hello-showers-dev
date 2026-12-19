import { useContext, useState, useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { comparisonPath, guideId, ReaderMode } from './guidePreview'

export function CopyAnchor({ path, anchor, label, compact = false }: {
  path: string; anchor: string; label: string; compact?: boolean
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timeout = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timeout)
  }, [copied])

  async function copy() {
    const url = new URL(path + '#' + anchor, location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  return (
    <button type="button" className={compact ? 'heading-link' : 'min-h-8 text-xs text-dim hover:text-ink'}
      aria-label={`Copy link to ${label}`} title="Copy section link" onClick={copy}>
      <span aria-live="polite">{copied ? 'Copied' : compact ? '#' : '# Link'}</span>
    </button>
  )
}

// Keep the copy button out of the heading's accessible name.
export function GuideHeading({ anchor, label, children, number, className = '' }: {
  anchor: string; label: string; children?: ReactNode; number?: number; className?: string
}) {
  const { pathname } = useLocation()
  const Heading = useContext(ReaderMode) ? 'h3' : 'h4'
  const shareable = pathname !== comparisonPath && pathname.startsWith('/projects/' + guideId)
  return (
    <div className={`guide-heading ${className}`}>
      <Heading tabIndex={-1} data-anchor={anchor}>
        {number && <span aria-hidden="true" className="absolute -left-8 bg-panel text-xs leading-6 text-dim">0{number}</span>}
        {children ?? label}
      </Heading>
      {shareable && <CopyAnchor path={pathname} anchor={anchor} label={label} compact />}
    </div>
  )
}
