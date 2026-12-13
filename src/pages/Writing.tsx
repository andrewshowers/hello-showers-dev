import { posts } from '../content/posts'
import { site } from '../content/site'

// Turns "2026-10-10" into "October 10, 2026". The date is read as UTC so it
// doesn't shift by a day for readers in other time zones.
function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function Writing() {
  // Newest first. [...posts] copies the list, because .reverse() changes
  // the list it's called on and we don't want to change the original.
  const newestFirst = [...posts].reverse()

  return (
    <>
      <title>{`Writing · ${site.name}`}</title>
      <h1>Writing</h1>
      <p>
        Posts live on my <a href={site.links.blog}>blog</a>, mostly about the homelab.
      </p>

      {newestFirst.map((post) => (
        <article className="card" key={post.url}>
          <h2>
            <a href={post.url}>{post.title}</a>
          </h2>
          <p className="meta">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </p>
          <p>{post.description}</p>
        </article>
      ))}
    </>
  )
}
