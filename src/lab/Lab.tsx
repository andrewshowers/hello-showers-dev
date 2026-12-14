// PROTOTYPE (redesign, /lab route). The "blend" home page: an ASCII server
// rack you can click, floating windows for each section, and a plain index
// underneath that works without any of the effects.
//
// Keys: Esc closes the open window; with no window open, Esc turns the
// effects (the 3D rack) off and on.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { site } from '../content/site'
import { LabWindow } from './LabWindow'
import { RackScene } from './RackScene'
import { findSection, sections } from './sections'
import './lab.css'

// Where this page lives. Sections open at /lab/<id>.
const base = '/lab'

export function Lab() {
  const { section: sectionId } = useParams()
  const active = findSection(sectionId)
  const navigate = useNavigate()
  const reducedMotion = usePrefersReducedMotion()
  const [effects, setEffects] = useState(true)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (sectionId) navigate(base)
      else setEffects((on) => !on)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sectionId, navigate])

  return (
    <div className="lab">
      <title>{`Lab · ${site.name}`}</title>

      <header className="lab-bar">
        <Link to={base}>{site.name.toUpperCase()}</Link>
        <span>SOFTWARE ENGINEER</span>
        <button type="button" onClick={() => setEffects((on) => !on)}>
          [ESC] EFFECTS {effects ? 'ON' : 'OFF'}
        </button>
      </header>

      <main className="lab-hero">
        <section className="lab-intro">
          <p className="lab-kicker">// hello.showers.dev</p>
          <h1>{site.tagline}</h1>
          <p>
            I'm a big believer in personal projects and in doing things "without a reason." Some
            of the best things I've learned came from building something just because I was
            curious. This site is one of them.
          </p>
          <p className="lab-hint">↳ Click a unit in the rack to open it.</p>
        </section>

        {effects && <RackScene
            base={base}
            activeId={active?.id}
            reducedMotion={reducedMotion}
          />}
      </main>

      {/* The plain index: always here, the only navigation on phones. */}
      <section className="lab-index" aria-labelledby="lab-index-title">
        <h2 id="lab-index-title">INDEX</h2>
        <ol>
          {sections.map((section, i) => (
            <li key={section.id}>
              <Link to={`${base}/${section.id}`} aria-current={active?.id === section.id}>
                <span className="index-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="index-name">{section.title}</span>
                <span className="index-note">{section.note}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <footer className="lab-footer">
        <a href={site.links.blog}>blog</a> / <a href={site.links.github}>github</a> /{' '}
        <Link to="/">old site</Link>
      </footer>

      {active && <LabWindow key={active.id} section={active} onClose={() => navigate(base)} />}
      {sectionId && !active && (
        <p className="lab-missing" role="status">
          No unit called "{sectionId}". <Link to={base}>Back to the rack</Link>.
        </p>
      )}
    </div>
  )
}

// true when the reader asked their system for less motion. Updates live if
// they change the setting while the page is open.
function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduced
}
