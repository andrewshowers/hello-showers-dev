// Every address on the site, with the title and description its link
// preview shows. Chat apps and search engines read these from the HTML the
// server sends; they don't run the site's JavaScript. So at build time,
// vite/pageHtml.ts writes one HTML file per address from this list, and
// sitemap.xml lists the same addresses.
//
// Everything here comes from sections.tsx and src/content: a new post or
// project gets its own page and sitemap line without another edit.

import { site } from './content/site'
import { projects } from './content/projects'
import { guideId, readerPath, readerTitle } from './home/guide'
import { sections } from './home/sections'

export type Page = {
  // The address, like /projects/homelab. No trailing slash.
  path: string
  // The browser tab's title, the same one the site shows once it's running.
  title: string
  description: string
}

// "My homelab · Andrew Showers". Home.tsx uses it for the tab title too, so
// the title in the HTML matches the one React sets.
export function pageTitle(name?: string) {
  return name ? `${name} · ${site.name}` : site.name
}

// "who I am, what I care about" → "Who I am, what I care about."
function sentence(note: string) {
  return note.charAt(0).toUpperCase() + note.slice(1) + '.'
}

// The site's address: https://hello.showers.dev
export const siteUrl = site.url

const guide = projects.find((project) => project.id === guideId)

export const pages: Page[] = [
  { path: '/', title: pageTitle(), description: site.description },
  ...sections.flatMap((section) => [
    {
      path: `/${section.id}`,
      title: pageTitle(section.title),
      description: sentence(section.note),
    },
    ...(section.items ?? []).map((item) => ({
      path: `/${section.id}/${item.id}`,
      title: pageTitle(item.title),
      description: item.description,
    })),
  ]),
  // The guide's reader view: the same chapters as one plain page.
  ...(guide ? [{ path: readerPath, title: readerTitle, description: guide.summary }] : []),
]

// The page for an address nothing lives at. Its file is 404.html: Cloudflare
// sends it, with a 404 status, for any address not listed above, and React
// shows the "No device found" message. Search engines are told not to list it.
export const notFound: Page = { path: '/404', title: pageTitle('Not found'), description: site.description }
