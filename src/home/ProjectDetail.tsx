import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import type { Project } from '../content/projects'
import { guideId, originalId, variantId } from './guidePreview'
import { LazyLikes } from './LazyReactions'

const WorkflowGuide = lazy(() => import('../content/PersonalWorkflow'))
const OriginalDraft = import.meta.env.DEV ? lazy(() => import('../content/AgentWorkflow')) : null

export function ProjectDetail({ project }: { project: Project }) {
  if (OriginalDraft && project.id === originalId) {
    return (
      <Suspense fallback={<p className="p-5">Loading the original draft…</p>}>
        <OriginalDraft project={project} />
      </Suspense>
    )
  }

  if (project.id === guideId || project.id === variantId) {
    return (
      <Suspense fallback={<p className="p-5">Loading the walkthrough…</p>}>
        <WorkflowGuide project={project} />
      </Suspense>
    )
  }

  return (
    <>
      <div className="mb-4 flex items-center gap-4 border-b border-line pb-4">
        <span aria-hidden="true" className="whitespace-pre text-xs/none">{project.art}</span>
        <div className="text-xs">
          <span className="block uppercase tracking-widest">{project.status}</span>
          <span className="text-dim">{project.stack}</span>
        </div>
      </div>
      <p>{project.summary}</p>
      {(project.id === 'this-site' || project.id === 'homelab') && (
        <Link to="/projects/agent-workflow">How I work with AI</Link>
      )}
      {project.links && (
        <>
          <h3>Links</h3>
          <ul className="border-t border-line">
            {project.links.map((link) => (
              <li key={link.url} className="border-b border-line py-2">
                <a href={link.url}>{link.label}</a>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* The id matches the window's path, and its row in the database. */}
      <LazyLikes itemId={`projects/${project.id}`} />
    </>
  )
}
