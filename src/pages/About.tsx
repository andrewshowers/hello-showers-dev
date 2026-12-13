import { site } from '../content/site'

export function About() {
  return (
    <>
      <title>{`About · ${site.name}`}</title>
      <h1>About</h1>

      {/* TODO(Andrew): your story. Keep it to what you'd say to someone you just met. */}
      <p>TODO: who I am, what I work on, and how I got into this.</p>

      <h2>Teaching</h2>
      <p>
        I help a few people learn computer science and how to build real projects with AI tools.
        This site doubles as the worked example: its{' '}
        <a href={site.links.source}>source code</a> is built in small steps, each one tagged, so
        you can see how it came together.
      </p>

      <h2>Elsewhere</h2>
      <ul>
        <li>
          <a href={site.links.blog}>Blog</a>: homelab write-ups
        </li>
        <li>
          <a href={site.links.github}>GitHub</a>
        </li>
      </ul>
    </>
  )
}
