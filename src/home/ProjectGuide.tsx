import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { Project } from '../content/projects'
import { GuideFormats } from './GuideFormats'
import { CopyAnchor } from './GuideHeading'
import { LazyLikes } from './LazyReactions'
import { chapterIds, chapterLabel, chapterMarkdown, readerPath, workflowSteps } from './guide'

type Chapter = { label: string; title: string; body: ReactNode }
type GuideProps = { project: Project; chapters: Chapter[]; sources: ReactNode }

export function GuideLink({ href, source, children }: { href: string; source?: boolean; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {source && <span aria-hidden="true" className="mr-1 text-xs">&lt;/&gt;</span>}
      {children}
      {!source && <span aria-hidden="true" className="text-xs">↗</span>}
    </a>
  )
}

function number(index: number) {
  return String(index + 1).padStart(2, '0')
}

export function ProjectGuide({ project, chapters, sources }: GuideProps) {
  const article = useRef<HTMLElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, { top: number; focus: Element | null }>())
  const [current, setCurrent] = useState(0)
  const [anchor, setAnchor] = useState('')
  const { hash, key } = useLocation()
  const navigate = useNavigate()
  const formats = <GuideFormats article={article} anchor={anchor} />

  // The window scrolls independently of the page. Track the headings in
  // this article only.
  useEffect(() => {
    const region = article.current!.closest('.window-content')!
    const headings = article.current!.querySelectorAll(':scope > section > h3')
    const anchors = article.current!.querySelectorAll<HTMLElement>('[data-anchor]')
    const update = () => {
      const top = region.getBoundingClientRect().top
      let active = 0
      headings.forEach((heading, index) => {
        if (heading.getBoundingClientRect().top <= top + 80) active = index
      })
      const length = region.scrollHeight - region.clientHeight
      if (region.scrollTop >= length - 1) active = headings.length - 1
      let nearest = ''
      for (const el of anchors) {
        if (el.getBoundingClientRect().top > top + 80) break
        nearest = el.dataset.anchor!
      }
      setAnchor(region.scrollTop === 0 ? '' : nearest)
      if (progress.current) progress.current.style.transform = `scaleX(${region.scrollTop / Math.max(1, length)})`
      setCurrent(active)
    }
    update()
    region.addEventListener('scroll', update)
    const observer = new ResizeObserver(update)
    observer.observe(article.current!)
    observer.observe(region)
    return () => {
      region.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [])

  // React loads the guide after the route, so native hash scrolling would
  // run too early.
  useEffect(() => {
    const region = article.current!.closest<HTMLElement>('.window-content')!
    // Back and Forward revisit a history entry. Return to the link that
    // started the jump, even when that entry had no fragment in its URL.
    const history = positions.current
    // Direct fragment changes can share the browser's initial location key.
    const entry = key + hash
    const saved = history.get(entry)
    if (saved) {
      region.scrollTop = saved.top
      const focus = saved.focus
      if (focus instanceof HTMLElement && region.contains(focus)) focus.focus({ preventScroll: true })
    } else if (!hash) {
      region.scrollTop = 0
    } else {
      const target = Array.from(article.current!.querySelectorAll<HTMLElement>('[data-anchor]'))
        .find(el => el.dataset.anchor === hash.slice(1))
      if (target?.tagName === 'SUMMARY') target.closest('details')!.open = true
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start' })
    }
    return () => {
      history.set(entry, { top: region.scrollTop, focus: document.activeElement })
    }
  }, [hash, key])

  function jump(index: number) {
    navigate('#' + chapterIds[index])
  }

  return (
    <>
      <div aria-hidden="true" className="sticky top-0 z-20 h-0">
        <div ref={progress} className="h-0.5 origin-left scale-x-0 bg-ink" />
      </div>
      <div className="workflow-guide mx-auto grid max-w-[62rem] desktop:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Guide contents" className="sticky top-0 z-10 min-w-0 self-start border-b border-line bg-panel desktop:max-h-[calc(88vh-3rem)] desktop:overflow-auto desktop:border-0 desktop:px-3 desktop:py-8">
          <div className="flex items-center gap-3 px-4 text-xs desktop:hidden">
            <label className="flex min-w-0 grow items-center gap-3">
              <span className="shrink-0 text-dim">Jump to</span>
              <select className="h-12 min-w-0 flex-1 bg-panel text-base" value={current}
                onChange={event => {
                  const value = event.target.value
                  if (value.startsWith('#')) navigate(value)
                  else jump(Number(value))
                }}>
                {chapters.map(({ label }, i) => <option value={i} key={label}>{chapterLabel(i, label)}</option>)}
                <optgroup label="Workflow steps">
                  {workflowSteps.map(([id, name], i) => <option key={id} value={'#' + id}>{chapterLabel(i, name)}</option>)}
                </optgroup>
              </select>
            </label>
            {anchor && anchor !== 'overview' &&
              <a href={readerPath + '#' + anchor} aria-label="Read this section in reader view" className="shrink-0 py-3">Read</a>}
          </div>
          <div className="hidden desktop:block">
            <div className="mb-4 pl-2 text-[11px] uppercase tracking-widest text-dim">[ Contents ]</div>
            {chapters.map(({ label }, i) => (
              <div key={label}>
                <button type="button"
                  className="group flex w-full items-center gap-3 px-2 py-3 text-left text-xs hover:underline aria-[current=location]:bg-ink aria-[current=location]:text-paper"
                  aria-current={i === current ? 'location' : undefined} onClick={() => jump(i)}>
                  <span className="text-dim group-aria-[current=location]:text-inherit">{number(i)}</span>{label}
                </button>
                {current === i && chapterIds[i] === 'workflow' && (
                  <ol className="my-1 ml-3 border-l border-line text-xs">
                    {workflowSteps.map(([id, name]) => (
                      <li key={id}>
                        <Link to={'#' + id} aria-current={anchor === id ? 'step' : undefined}
                          className="block px-3 py-2 no-underline not-hover:text-dim hover:underline aria-[current=step]:font-bold aria-[current=step]:not-hover:text-ink aria-[current=step]:underline">
                          {name}
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
            {formats}
            <div className="mt-5 grid gap-3 border-t border-line px-2 pt-5 text-xs">{sources}</div>
          </div>
        </nav>
        <article ref={article} className="min-w-0 wrap-anywhere px-5 pb-6 leading-6 desktop:border-l desktop:border-line desktop:px-8 lg:px-12">
          {chapters.map(({ label, title, body }, i) => (
            <section key={label} className="relative border-b border-line py-7 last:border-0">
              <div className="absolute top-6 right-0"><CopyAnchor path={'/projects/' + project.id} anchor={chapterIds[i]} label={label} /></div>
              <h3 data-markdown={chapterMarkdown(i, label, title)} data-anchor={chapterIds[i]} tabIndex={-1} className="mt-0! mb-4 text-ink normal-case tracking-normal">
                <span className="mb-3 block pr-14 text-[11px] uppercase tracking-widest text-dim">
                  {chapterLabel(i, label)}{i === 0 && <span className="whitespace-nowrap max-sm:block"><span className="max-sm:hidden"> · </span>{project.status}</span>}
                </span>
                <span className={i === 0 ? 'text-2xl font-medium tracking-tight sm:text-3xl' : 'text-xl font-medium'}>{title}</span>
              </h3>
              {i === 0 && <div className="desktop:hidden">{formats}</div>}
              {body}
              <div className="mt-5 flex items-center justify-between gap-2 text-xs">
                {i > 0 && <button className="min-h-11 hover:underline" onClick={() => jump(i - 1)}>← {chapters[i - 1].label}</button>}
                {i + 1 < chapters.length && <button className="ml-auto min-h-11 hover:underline" onClick={() => jump(i + 1)}>{chapters[i + 1].label} →</button>}
              </div>
            </section>
          ))}
          <div className="grid gap-3 desktop:hidden">{sources}</div>
          <LazyLikes itemId={`projects/${project.id}`} />
        </article>
      </div>
    </>
  )
}
