import { useState, useEffect, type RefObject } from 'react'
import { guideMarkdown } from './guideMarkdown'
import { readerPath } from './guidePreview'

export function GuideFormats({ article, reading = false, anchor = '' }: {
  article: RefObject<HTMLElement | null>
  reading?: boolean
  anchor?: string
}) {
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState('')
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    const text = guideMarkdown(article.current!)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setFallback(text)
    }
  }

  function download() {
    const file = new Blob([guideMarkdown(article.current!)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.download = 'agent-workflow.md'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div data-skip-md="" className="guide-formats text-xs">
      {!reading && <a href={readerPath + (anchor ? '#' + anchor : '')} target="_blank" rel="noopener noreferrer">Reader view ↗</a>}
      <details>
        <summary className="cursor-pointer">TL;DR? Just give my agent the .md</summary>
        <div className="flex flex-wrap gap-x-4">
          <button type="button" className="underline" onClick={copy} aria-live="polite">{copied ? 'Copied!' : 'Copy .md'}</button>
          <button type="button" className="underline" onClick={download}>Download .md</button>
        </div>
        {fallback && <textarea aria-label="Markdown to copy" className="w-full border border-line p-2"
          readOnly rows={5} value={fallback} onFocus={event => event.target.select()} />}
      </details>
    </div>
  )
}
