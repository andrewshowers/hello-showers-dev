import { site } from '../content/site'
import { values } from '../content/values'

// The About window's content. Plain HTML, styled by tag in index.css
// (.window-content); the window's title bar is its heading.
export function About() {
  return (
    <>
      <h2>What I care about</h2>
      {values.map((value) => (
        <p key={value.title}>
          <strong>{value.title}.</strong> {value.text}
        </p>
      ))}

      <h2>Teaching</h2>
      <p>
        I help a few people learn computer science and how to build real projects with AI tools.
        This site doubles as the worked example: its{' '}
        <a href={site.links.source}>source code</a> is built in small steps, each one tagged, so
        you can see how it came together.
      </p>

      <h2>Off the keyboard</h2>
      <p>Huh? What's that?</p>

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
