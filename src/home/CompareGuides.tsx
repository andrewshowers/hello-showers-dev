import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import AgentWorkflow from '../content/AgentWorkflow'
import PersonalWorkflow from '../content/PersonalWorkflow'
import { projects } from '../content/projects'
import { chapterFor, chapterIds, guideId, originalId, originalPath, variantId, variantPath } from './guidePreview'

const project = projects.find(item => item.id === guideId)!
const drafts = [
  { name: 'Original', path: originalPath, guide: <AgentWorkflow project={{ ...project, id: originalId }} /> },
  { name: 'Personal', path: variantPath, guide: <PersonalWorkflow project={{ ...project, id: variantId }} /> },
]

// Local editing aid. Each pane has its own scroll position. A chapter
// change jumps both to the same place without syncing individual scrolls.
export default function CompareGuides() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [mobile, setMobile] = useState(0)
  const chapter = chapterFor(hash)
  const [picks, setPicks] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('workflow-draft-picks') || '{}') }
    catch { return {} }
  })
  function choose(value: string) {
    const next = { ...picks, [chapter]: value }
    setPicks(next)
    try { localStorage.setItem('workflow-draft-picks', JSON.stringify(next)) }
    catch { /* Keep the picks in memory when browser storage is off. */ }
  }

  return (
    <main className="flex h-dvh flex-col bg-paper font-mono text-sm text-ink">
      <title>Compare AI workflow drafts</title>
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-2 text-xs">
        <h1 className="hidden uppercase tracking-widest lg:block">[ Compare drafts ]</h1>
        <a href={`/projects/${guideId}#${chapter}`}>Combined guide ↗</a>
        <label>Chapter
          <select value={chapter} className="ml-2 h-10 max-w-44 bg-panel px-2 capitalize"
            onChange={event => navigate('#' + event.target.value)}>
            {chapterIds.map(id => <option key={id} value={id}>{id}{picks[id] && ' · ' + picks[id]}</option>)}
          </select>
        </label>
        <label>My pick
          <select value={picks[chapter] || ''} className="ml-2 h-10 bg-panel px-2"
            onChange={event => choose(event.target.value)}>
            <option value="">Undecided</option>
            <option>Original</option><option>Personal</option><option>Mix both</option>
          </select>
        </label>
        <button className="min-h-10 underline md:hidden" onClick={() => setMobile(1 - mobile)}>Show {drafts[1 - mobile].name}</button>
      </header>
      <div className="grid min-h-0 grow grid-cols-1 grid-rows-1 gap-px bg-line md:grid-cols-2">
        {drafts.map(({ name, path, guide }, i) => (
          <div key={path} className={`flex min-w-0 flex-col bg-panel max-md:col-start-1 max-md:row-start-1 ${mobile === i ? '' : 'max-md:invisible'}`}>
            <div className="flex items-center justify-between border-b border-line bg-paper px-5 py-3">
              <h2 className="text-xs uppercase tracking-widest">{name}</h2>
              <a className="text-xs" href={path + '#' + chapter}>Open full guide ↗</a>
            </div>
            <div role="region" aria-label={name} tabIndex={0}
              className="window-content min-h-0 grow scroll-pt-7 overflow-auto overscroll-contain focus-visible:outline-offset-[-3px]">
              {guide}
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
