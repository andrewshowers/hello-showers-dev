import { NavLink, Outlet } from 'react-router'
import { site } from '../content/site'

// The frame around every page: header with navigation, the page itself, and
// a footer. <Outlet /> is where React Router puts the page for the current URL.
export function Layout() {
  return (
    <>
      <header className="site-header">
        <NavLink to="/" className="site-name">
          {site.name}
        </NavLink>
        <nav aria-label="Main">
          {/* NavLink adds class="active" to the link for the page you're on. */}
          <NavLink to="/about">About</NavLink>
          <NavLink to="/projects">Projects</NavLink>
          <NavLink to="/writing">Writing</NavLink>
          <NavLink to="/setup">Setup</NavLink>
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        Built with React, Vite and TypeScript, hosted on Cloudflare.{' '}
        <a href={site.links.source}>Source on GitHub</a>.
      </footer>
    </>
  )
}
