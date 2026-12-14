import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { Lab } from './lab/Lab'
import { About } from './pages/About'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Projects } from './pages/Projects'
import { Setup } from './pages/Setup'
import { Writing } from './pages/Writing'

// Which page to show for which URL. Every route is inside <Layout>, so every
// page gets the same header and footer.
export default function App() {
  return (
    <Routes>
      {/* PROTOTYPE: the redesign, on its own route with its own look. */}
      <Route path="lab/:section?/:item?" element={<Lab />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="projects" element={<Projects />} />
        <Route path="writing" element={<Writing />} />
        <Route path="setup" element={<Setup />} />
        {/* "*" matches anything not listed above. */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
