import { lazy } from 'react'
import { guideId, readerPath } from './home/guide'
import { Route, Routes, useLocation } from 'react-router'
import { LazyBoundary, LoadError } from './home/LazyBoundary'
import { Home } from './home/Home'

const Reader = lazy(() => import('./content/AgentWorkflow').then(m => ({ default: m.Reader })))

// The reader and the guide share a file. Follow a regular link to fetch
// the site again and keep the reader's place in the guide.
function ReaderError() {
  const { hash } = useLocation()
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6 font-mono text-ink">
      <h1 className="text-xl">How I work with AI</h1>
      <LoadError part="the reader view" />
      <a href={'/projects/' + guideId + hash}>← Back to the guide</a>
    </main>
  )
}

// Which page to show for which URL. There's one page, Home: the rack. A
// section's window opens on top of it at /<section> (/about, /projects), and
// an item's window at /<section>/<item> (/projects/homelab).
export default function App() {
  return (
    <Routes>
      <Route path={readerPath} element={
        <LazyBoundary fallback={<ReaderError />}>
          <Reader />
        </LazyBoundary>
      } />
      <Route path="/:section?/:item?" element={<Home />} />
      {/* "*" matches anything longer; Home says nothing lives there. */}
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
