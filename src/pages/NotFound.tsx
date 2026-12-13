import { Link } from 'react-router'
import { site } from '../content/site'

// Shown for any URL that doesn't match a page.
export function NotFound() {
  return (
    <>
      <title>{`Not found · ${site.name}`}</title>
      <h1>Page not found</h1>
      <p>
        Nothing lives at this address. Try the <Link to="/">home page</Link>.
      </p>
    </>
  )
}
