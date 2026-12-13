import { Link } from 'react-router'
import { posts } from '../content/posts'
import { site } from '../content/site'

export function Home() {
  // Posts are listed oldest first in posts.ts; take the newest one.
  const latest = posts.at(-1)

  return (
    <>
      {/* React 19 moves a <title> rendered anywhere into the page's <head>. */}
      <title>{site.name}</title>

      <section className="intro">
        <h1>Hi, I'm {site.name.split(' ')[0]}.</h1>
        <p className="lead">{site.tagline}</p>
        <p>
          {/* TODO(Andrew): a few sentences: what you do, what you're into, what this site is for. */}
          TODO: a short introduction. For now, the <Link to="/projects">projects</Link> and{' '}
          <Link to="/writing">writing</Link> pages are the best place to start.
        </p>
      </section>

      {latest && (
        <section>
          <h2>Latest post</h2>
          <article className="card">
            <h3>
              <a href={latest.url}>{latest.title}</a>
            </h3>
            <p>{latest.description}</p>
          </article>
        </section>
      )}
    </>
  )
}
