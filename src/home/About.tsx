import { site } from '../content/site'
import { values } from '../content/values'

// The About window's content. Plain HTML, styled by tag in index.css
// (.window-content); the window's title bar is its heading.
export function About() {
  return (
    <>
      {site.intro.map(paragraph => <p key={paragraph} className="desktop:hidden">{paragraph}</p>)}
      <h3>What I care about</h3>
      <ol className="border-t border-line">
        {values.map((value, i) => (
          <li key={value.title} className="border-b border-line py-4">
            <h4 className="mb-1 font-medium">
              <span aria-hidden="true" className="mr-3 text-xs text-dim">{String(i + 1).padStart(2, '0')}</span>
              {value.title}
            </h4>
            <p className="mb-0! leading-relaxed text-[#bcbcb9]">{value.text}</p>
          </li>
        ))}
      </ol>

      <h3>Teaching</h3>
      <p>
        I enjoy helping people learn computer science and how to build real projects with AI tools.
        This site doubles as the worked example: its{' '}
        <a href={site.links.source}>source code</a> is built in small steps, each one tagged, so
        you can see how it came together.
      </p>

      <h3>Off the keyboard</h3>
      <p>Huh? What's that?</p>

      <h3>Elsewhere</h3>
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
