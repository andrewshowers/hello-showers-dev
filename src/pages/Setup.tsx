import { site } from '../content/site'
import { setup } from '../content/setup'

export function Setup() {
  return (
    <>
      <title>{`Setup · ${site.name}`}</title>
      <h1>Setup</h1>
      <p>The hardware and tools I work with.</p>

      {setup.map((group) => (
        <section key={group.heading}>
          <h2>{group.heading}</h2>
          <dl className="setup">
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
