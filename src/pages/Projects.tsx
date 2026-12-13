import { projects } from '../content/projects'
import { site } from '../content/site'

export function Projects() {
  return (
    <>
      <title>{`Projects · ${site.name}`}</title>
      <h1>Projects</h1>

      {/* .map() turns each project into a card. React needs a unique `key` on
          each item in a list so it can tell them apart when the list changes. */}
      {projects.map((project) => (
        <article className="card" key={project.name}>
          <h2>{project.name}</h2>
          <p>{project.summary}</p>
          {project.links && (
            <p className="links">
              {project.links.map((link) => (
                <a href={link.url} key={link.url}>
                  {link.label}
                </a>
              ))}
            </p>
          )}
        </article>
      ))}
    </>
  )
}
