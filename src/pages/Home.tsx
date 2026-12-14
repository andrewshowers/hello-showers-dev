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
          I'm a big believer in personal projects and in doing things "without a reason." Some of
          the best things I've learned came from building something just because I was curious.
          This site is <Link to="/projects">one of them</Link>.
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
