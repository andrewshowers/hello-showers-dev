import { lazy, Suspense } from 'react'
import { readerPath } from './home/guide'
import { Route, Routes } from 'react-router'
import { Home } from './home/Home'

const Reader = lazy(() => import('./content/AgentWorkflow').then(m => ({ default: m.Reader })))

// Which page to show for which URL. There's one page, Home: the rack. A
// section's window opens on top of it at /<section> (/about, /projects), and
// an item's window at /<section>/<item> (/projects/homelab).
export default function App() {
  return (
    <Routes>
      <Route path={readerPath} element={<Suspense fallback={null}><Reader /></Suspense>} />
      <Route path="/:section?/:item?" element={<Home />} />
      {/* "*" matches anything longer; Home says nothing lives there. */}
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
