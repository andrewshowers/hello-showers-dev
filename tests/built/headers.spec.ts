import { expect, test } from '@playwright/test'

test('only built assets get long-lived cache headers', async ({ request }) => {
  const home = await request.get('/')
  const html = await home.text()
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
  expect(files.length).toBeGreaterThan(0)
  for (const [, path] of files) {
    const asset = await request.get(path)
    expect(asset.status(), path).toBe(200)
    expect(asset.headers()['cache-control'], path).toContain('max-age=31536000')
    expect(asset.headers()['cache-control'], path).toContain('immutable')
  }

  // A stale link to a missing chunk must never cache the error for a year.
  const missing = await request.get('/assets/missing-chunk.js')
  expect(missing.status()).toBe(404)
  for (const response of [home, missing, await request.get('/robots.txt')]) {
    expect(response.headers()['cache-control'] ?? '').not.toMatch(/immutable|max-age=31536000/)
  }
})

test('pages restrict scripts and framing while allowing clipboard writes', async ({ request }) => {
  const headers = (await request.get('/projects/homelab')).headers()
  expect(headers['content-security-policy']).toContain("script-src 'self';")
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('no-referrer')
  expect(headers['permissions-policy']).toContain('clipboard-write=(self)')
})
