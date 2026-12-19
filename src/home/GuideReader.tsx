import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { GuideFormats } from './GuideFormats'
import { CopyAnchor } from './GuideHeading'
import { chapterIds, chapterLabel, chapterMarkdown, guideDate, guideId, PersonalStyle, ReaderMode, readerPath } from './guidePreview'
import './reader.css'

export function GuideReader({ chapters }: { chapters: { label: string; title: string; body: ReactNode }[] }) {
  const article = useRef<HTMLElement>(null)
  const { hash, key } = useLocation()
  useEffect(() => {
    const target = Array.from(article.current!.querySelectorAll<HTMLElement>('[data-anchor]'))
      .find(el => el.dataset.anchor === hash.slice(1))
    target?.focus({ preventScroll: true })
    target?.scrollIntoView()
  }, [hash, key])

  return (
    <ReaderMode.Provider value={true}>
      <PersonalStyle.Provider value={true}>
        <main className="guide-reader">
          <title>How I work with AI · Reader view</title>
          <header>
            <a href={'/projects/' + guideId + hash}>← Interactive guide</a>
            <GuideFormats article={article} reading />
          </header>
          <h1>How I work with AI</h1>
          <p>Andrew Showers<span className="whitespace-nowrap max-[23rem]:block"><span className="max-[23rem]:hidden"> · </span>{guideDate}</span></p>
          <nav aria-label="Reader contents">
            <details>
              <summary>Contents</summary>
              {chapters.map(({ label }, index) => (
                <Link key={label} to={'#' + chapterIds[index]}>{chapterLabel(index, label)}</Link>
              ))}
            </details>
          </nav>
          <article ref={article}>
            {chapters.map(({ title, body, label }, index) => (
              <section key={title}>
                <div className="guide-heading">
                  <h2 tabIndex={-1} data-markdown={chapterMarkdown(index, label, title)} data-anchor={chapterIds[index]}>{title}</h2>
                  <CopyAnchor path={readerPath} anchor={chapterIds[index]} label={title} compact />
                </div>
                {body}
              </section>
            ))}
          </article>
        </main>
      </PersonalStyle.Provider>
    </ReaderMode.Provider>
  )
}
