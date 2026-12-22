import { useState } from 'react'
import { useNavigate } from 'react-router'
import { sections } from './sections'

// A tiny command line for getting around the site, opened by typing "help" on
// the home page. It only knows a few words; anything else lists them.
export function Console({ close }: { close: () => void }) {
  const navigate = useNavigate()
  const [output, setOutput] = useState('Try ls, open projects, whoami or exit.')
  return (
    <form
      onSubmit={(event) => {
        // Handle Enter here instead of letting the browser submit the form.
        event.preventDefault()
        const input = event.currentTarget.elements.namedItem('command') as HTMLInputElement
        const command = input.value.trim().toLowerCase()
        input.value = ''
        const section = sections.find(({ id }) => command === `open ${id}`)
        if (section) {
          close()
          navigate(`/${section.id}`)
        } else if (command === 'exit') close()
        else if (command === 'ls') setOutput(sections.map(({ id }) => id).join('  '))
        else if (command === 'whoami') setOutput('guest@hello.showers.dev')
        else setOutput('Commands available — ls, open <section>, whoami, exit')
      }}
    >
      <p role="status" className="whitespace-pre-wrap text-dim">{output}</p>
      <label className="flex gap-2">
        &gt;
        <input name="command" autoComplete="off" aria-label="Site command" className="min-w-0 grow text-base mouse:text-sm" />
      </label>
    </form>
  )
}
