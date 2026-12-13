import { site } from '../content/site'
import { uses } from '../content/uses'

export function Uses() {
  return (
    <>
      <title>{`Uses · ${site.name}`}</title>
      <h1>Uses</h1>
      <p>The hardware and tools I work with.</p>

      {uses.map((group) => (
        <section key={group.heading}>
          <h2>{group.heading}</h2>
          <dl className="uses">
            {group.items.map((item) => (
              <div key={item.name}>
                <dt>{item.name}</dt>
                <dd>{item.note}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  )
}
