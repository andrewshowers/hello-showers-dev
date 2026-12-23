import { lazy } from 'react'
import { LazyBoundary, LoadError } from './LazyBoundary'
import { Link } from 'react-router'
import type { Project } from '../content/projects'
import { guideId } from './guide'
import { LazyLikes } from './LazyReactions'

// The guide is long, so it loads only when someone opens it.
const WorkflowGuide = lazy(() => import('../content/AgentWorkflow'))

export function ProjectDetail({ project }: { project: Project }) {
  if (project.id === guideId) {
    return (
      <LazyBoundary
        loading={<p className="p-5">Loading the walkthrough…</p>}
        fallback={<div className="p-5"><LoadError part="the AI guide" /></div>}
      >
        <WorkflowGuide project={project} />
      </LazyBoundary>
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
