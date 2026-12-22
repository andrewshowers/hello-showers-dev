// A Vite plugin that gives every address its own HTML file, so a shared link
// previews as that page (its title and description), not as the home page.
//
// After Vite builds index.html, this copies it once per address in
// src/pages.ts with that page's title, description and address filled in:
//   /                  → index.html
//   /projects          → projects.html
//   /projects/homelab  → projects/homelab.html
// Cloudflare serves projects/homelab.html at /projects/homelab, with no
// trailing slash and no redirect (see cloudflare.config.ts). The page itself
// is still the same React app: only the <head> differs.
//
// It also writes 404.html (for addresses nothing lives at) and sitemap.xml.
//
// `pnpm run dev` has none of these files, so there every page address gets
// index.html (see devFallback below).
import { runnerImport, type Connect, type Plugin } from 'vite'

// The shape of src/pages.ts. (That file is part of the app, so this config
// can't import its types directly; runnerImport loads it at build time.)
type Page = { path: string; title: string; description: string }
type PagesModule = { pages: Page[]; notFound: Page; siteUrl: string }

export function pageHtml(): Plugin[] {
  return [writePages(), devFallback()]
}

function writePages(): Plugin {
  return {
    name: 'page-html',
    // Only when building, and only the files sent to the browser.
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    // Run after Vite has written index.html into the bundle.
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('page-html: index.html is missing from the build')
      const template = String(index.source)

      // runnerImport compiles src/pages.ts (and the .tsx files it imports)
      // the way the app is compiled, then runs it here in Node.
      const { module } = await runnerImport<PagesModule>('/src/pages.ts', {
        configFile: false,
        root: this.environment.config.root,
        logLevel: 'error',
      })
      const { pages, notFound, siteUrl } = module

      for (const page of pages) {
        const url = siteUrl + page.path
        let html = fillHead(template, page)
        html = setTag(html, 'meta', 'property="og:url"', `<meta property="og:url" content="${escape(url)}" />`)
        html = setTag(html, 'link', 'rel="canonical"', `<link rel="canonical" href="${escape(url)}" />`)
        if (page.path === '/') index.source = html
        else this.emitFile({ type: 'asset', fileName: page.path.slice(1) + '.html', source: html })
      }

      // The not-found page: no address of its own, and not for search results.
      let html = fillHead(template, notFound)
      html = setTag(html, 'meta', 'property="og:url"', '')  // '' removes it
      html = setTag(html, 'link', 'rel="canonical"', '<meta name="robots" content="noindex" />')
      this.emitFile({ type: 'asset', fileName: '404.html', source: html })

      // The sitemap: every address, for search engines. robots.txt points here.
      const urls = pages.map((page) => `  <url><loc>${escape(siteUrl + page.path)}</loc></url>`)
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls,
          '</urlset>',
          '',
        ].join('\n'),
      })
    },
  }
}

// In development, answer a page address (like /projects/homelab) with
// index.html, and let React show the page. Without this, the 404-page setting
// in cloudflare.config.ts would answer 404: the per-page files only exist
// after a build.
function devFallback(): Plugin {
  return {
    name: 'page-html:dev',
    apply: 'serve',
    // Before the Cloudflare plugin, which would otherwise answer first.
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req: Connect.IncomingMessage, _res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        // A browser opening a page: not a script, image or Vite's own files.
        const isPage = req.method === 'GET' && req.headers.accept?.includes('text/html')
          && !path.includes('.') && !path.startsWith('/@') && !path.startsWith('/cdn-cgi/')
        // The Cloudflare plugin reads originalUrl, so change both. The
        // browser still shows the address it asked for.
        if (isPage && path !== '/') req.url = req.originalUrl = '/'
        next()
      })
    },
  }
}

// Put a page's title and description in the tags that show them.
function fillHead(html: string, page: Page) {
  const title = escape(page.title)
  const description = escape(page.description)
  html = setTag(html, 'title', '', `<title>${title}</title>`)
  html = setTag(html, 'meta', 'name="description"', `<meta name="description" content="${description}" />`)
  html = setTag(html, 'meta', 'property="og:title"', `<meta property="og:title" content="${title}" />`)
  html = setTag(html, 'meta', 'property="og:description"', `<meta property="og:description" content="${description}" />`)
  return html
}

// Replace the one tag in index.html that matches, like <meta name="description" ...>.
// If index.html changes so the tag can't be found, stop the build rather
// than quietly send pages without it.
function setTag(html: string, tag: string, attribute: string, replacement: string) {
  // An empty replacement removes the tag's whole line.
  const before = replacement ? '' : '\\n\\s*'
  const pattern = tag === 'title'
    ? /<title>[^<]*<\/title>/
    : new RegExp(`${before}<${tag} ${attribute}[^>]*>`)
  if (!pattern.test(html)) throw new Error(`page-html: index.html has no <${tag} ${attribute}>`)
  // A function, so a "$" in a title isn't read as a special pattern.
  return html.replace(pattern, () => replacement)
}

// Characters that would end an attribute or start a tag.
function escape(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
