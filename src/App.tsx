import { lazy, Suspense } from 'react'
import { comparisonPath, readerPath } from './home/guidePreview'
import { Route, Routes } from 'react-router'
import { Home } from './home/Home'

const Reader = lazy(() => import('./content/PersonalWorkflow').then(m => ({ default: m.Reader })))
const CompareGuides = import.meta.env.DEV ? lazy(() => import('./home/CompareGuides')) : null

// Which page to show for which URL. There's one page, Home: the rack. A
// section's window opens on top of it at /<section> (/about, /projects), and
// an item's window at /<section>/<item> (/projects/homelab).
export default function App() {
  return (
    <Routes>
      <Route path={readerPath} element={<Suspense fallback={null}><Reader /></Suspense>} />
      {CompareGuides && <Route path={comparisonPath} element={
        <Suspense fallback={null}><CompareGuides /></Suspense>
      } />}
      <Route path="/:section?/:item?" element={<Home />} />
      {/* "*" matches anything longer; Home says nothing lives there. */}
      <Route path="*" element={<Home />} />
    </Routes>
  )
}
