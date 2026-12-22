// Checks the built site: every address has its own link preview, the sitemap
// lists exactly those addresses, and unknown addresses still get the
// "No device found" message without being indexed.
import { test, expect } from '@playwright/test'
import { runnerImport } from 'vite'

type Page = { path: string; title: string; description: string }

// The list the build used, loaded the same way (see vite/pageHtml.ts), plus
// the content files, to check nothing in them was left out.
const load = <T>(file: string) =>
  runnerImport<T>(file, { configFile: false, root: process.cwd(), logLevel: 'error' }).then((m) => m.module)
const { pages, siteUrl } = await load<{ pages: Page[]; siteUrl: string }>('/src/pages.ts')
const { projects } = await load<{ projects: { id: string; name: string }[] }>('/src/content/projects.ts')
const { posts } = await load<{ posts: { id: string; description: string }[] }>('/src/content/posts.ts')

// How the build writes text into an attribute (vite/pageHtml.ts).
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

test.beforeEach(async ({ page, baseURL }) => {
  // The built site talks to the real database: keep the tests offline.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort())
})

test('the page list covers every section, project and post', () => {
  const paths = pages.map((page) => page.path)
  expect(paths).toEqual(expect.arrayContaining([
    '/', '/about', '/setup', '/projects', '/writing', '/guestbook', '/projects/agent-workflow/read',
    ...projects.map((project) => `/projects/${project.id}`),
    ...posts.map((post) => `/writing/${post.id}`),
  ]))
  expect(new Set(paths).size).toBe(paths.length)
  // Each page has its own title.
  expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length)
  expect(pages).toContainEqual(expect.objectContaining({ path: '/projects/homelab', title: 'My homelab · Andrew Showers' }))
  expect(pages.find((page) => page.path === `/writing/${posts[0].id}`)?.description).toBe(posts[0].description)
  for (const page of pages) expect(page.description, page.path).toBeTruthy()
})

for (const entry of pages) {
  const { path } = entry
  test(`${path} is served with its own title, description and address`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status()).toBe(200)
    const html = await response.text()
    const url = siteUrl + path
    const title = escape(entry.title)
    const description = escape(entry.description)
    // One of each tag, holding this page's values.
    const tags = [
      `<title>${title}</title>`,
      `<meta name="description" content="${description}" />`,
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<link rel="canonical" href="${url}" />`,
    ]
    for (const tag of tags) expect(html.split(tag).length - 1, tag).toBe(1)
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html).not.toContain('noindex')
  })
}

test('the sitemap lists exactly the pages, and robots.txt points to it', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const listed = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1])
  expect(listed.toSorted()).toEqual(pages.map((page) => siteUrl + page.path).toSorted())
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${siteUrl}/sitemap.xml`)
})

test('addresses keep their form: no trailing slash, no .html', async ({ request }) => {
  for (const path of ['/projects/homelab/', '/projects/homelab.html']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBeGreaterThanOrEqual(300)
    expect(response.status(), path).toBeLessThan(400)
    expect(new URL(response.headers().location, siteUrl).pathname, path).toBe('/projects/homelab')
  }
})

test('an unknown address says so, with a 404 status and no indexing', async ({ page, request }) => {
  for (const path of ['/nope', '/projects/nope', '/about/a/b']) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(404)
    const html = await response.text()
    expect(html).toContain('<meta name="robots" content="noindex" />')
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('og:url')
  }
  await page.goto('/projects/nope')
  await expect(page.getByRole('status')).toContainText('No device found at /projects/nope')
  await expect(page).toHaveTitle('Not found · Andrew Showers')
})

test('opening an address directly, refreshing and going back all work', async ({ page }) => {
  await page.goto('/projects/homelab')
  const homelab = page.getByRole('dialog', { name: 'My homelab' })
  await expect(homelab).toBeVisible()
  await expect(page).toHaveTitle('My homelab · Andrew Showers')

  await page.reload()
  await expect(homelab).toBeVisible()
  await expect(page).toHaveURL(/\/projects\/homelab$/)

  await page.getByRole('link', { name: /hello\.showers\.dev/ }).click()
  await expect(page).toHaveURL(/\/projects\/this-site$/)
  await expect(page).toHaveTitle('hello.showers.dev · Andrew Showers')

  await page.goBack()
  await expect(page).toHaveURL(/\/projects\/homelab$/)
  await expect(homelab).toBeVisible()
  await expect(page).toHaveTitle('My homelab · Andrew Showers')

  // The reader view, opened directly.
  await page.goto('/projects/agent-workflow/read')
  await expect(page.getByRole('heading', { level: 1, name: 'How I work with AI' })).toBeVisible()
  await expect(page).toHaveTitle('How I work with AI · Reader view')
})
