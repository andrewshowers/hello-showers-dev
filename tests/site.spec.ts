import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const post = '/writing/separation-of-repo-and-state'

test.beforeEach(async ({ page, baseURL }) => {
  // Block external requests even if a future refactor moves the client.
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== baseURL) return route.abort()
    if (url.pathname === '/src/lib/supabase.ts') {
      return route.fulfill({ path: 'tests/database.js', contentType: 'text/javascript' })
    }
    return route.continue()
  })
})

async function signIn(page: Page) {
  await page.getByLabel('Or sign in with email').fill('reader@example.com')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  const code = page.getByLabel('Code', { exact: true })
  await code.fill('123 456')
  await expect(code).toHaveValue('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Signed in as @reader.', { exact: false })).toBeVisible()
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map(v => [v.id, v.nodes.map(node => node.target)])).toEqual([])
}

test('keyboard navigation works with reduced motion and effects off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const effects = page.getByRole('button', { name: 'Effects' })
  await effects.click()
  await expect(effects).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('3')
  await expect(page).toHaveURL('/projects')
  await page.getByRole('link', { name: /My homelab/ }).click()
  await expect(page).toHaveURL('/projects/homelab')
  await expect(page.getByRole('dialog', { name: 'My homelab' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/projects')
  await expect(page.getByRole('dialog', { name: 'My homelab' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await checkAccessibility(page)
})

// Effects on and off: the intro must stay where it is (issue #16).
async function introStaysPut(page: Page) {
  await page.goto('/')
  const heading = page.getByRole('heading', { level: 1 })
  const before = await heading.boundingBox()
  expect(before).not.toBeNull()
  await page.keyboard.press('Escape')
  expect(await heading.boundingBox()).toEqual(before)
  await page.keyboard.press('Escape')
  expect(await heading.boundingBox()).toEqual(before)
}

test('the intro stays put when effects are toggled', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await introStaysPut(page)
  // Open the guide, then turn effects off: it closes and the intro still
  // doesn't move.
  const heading = page.getByRole('heading', { level: 1 })
  const before = await heading.boundingBox()
  const guide = page.getByRole('button', { name: /How the rack works/ })
  await guide.click()
  await page.keyboard.press('Escape')
  expect(await heading.boundingBox()).toEqual(before)
  // The hidden hint and toggle can't be seen or reached with Tab.
  await expect(page.getByText('Click a unit in the rack to open it.')).toBeHidden()
  await expect(guide).toBeHidden()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('[inert]'))).toBe(false)
  }
})

// Desktop fits the window: no vertical scrolling at common sizes (issue #19).
const scrolls = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)

for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080], [2560, 1440]]) {
  test(`the home page fits a ${width}×${height} window with effects on and off`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const effects = page.getByRole('button', { name: 'Effects' })
    await expect(effects).toHaveAttribute('aria-pressed', 'true')
    expect(await scrolls(page)).toBe(false)
    await effects.click()
    await expect(effects).toHaveAttribute('aria-pressed', 'false')
    expect(await scrolls(page)).toBe(false)
  })
}

test('a window too short to fit scrolls, and nothing is cut off', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 })
  await page.goto('/')
  expect(await scrolls(page)).toBe(true)
  // The intro stays inside <main>: it pushes the page longer, not past the rack.
  const intro = await page.locator('main > section').boundingBox()
  const main = await page.locator('main').boundingBox()
  expect(intro!.y + intro!.height).toBeLessThanOrEqual(main!.y + main!.height)
  // The index and footer can be scrolled to.
  const footer = page.getByRole('contentinfo')
  await footer.scrollIntoViewIfNeeded()
  await expect(footer).toBeInViewport()
  await expect(page.getByRole('region', { name: 'Index' }).getByRole('link', { name: /Guestbook/ })).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the intro stays put when Esc is pressed', async ({ page }) => {
    await introStaysPut(page)
  })

  test('the page still scrolls', async ({ page }) => {
    await page.goto('/')
    expect(await scrolls(page)).toBe(true)
  })

  test('the index and post work without downloading the rack', async ({ page }) => {
    const rack: string[] = []
    page.on('request', request => {
      if (/RackScene|\/three[.]/.test(request.url())) rack.push(request.url())
    })
    await page.goto('/')
    await page.getByRole('link', { name: /Writing/ }).click()
    await page.getByRole('link', { name: /Separation of Repo/ }).click()
    await expect(page).toHaveURL(post)
    await expect(page.getByText('No comments yet.')).toBeVisible()
    await checkAccessibility(page)
    expect(rack).toEqual([])

    // Make sure the test can actually see the download when requested.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Writing' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: /Separation/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: /How the rack works/ }).click()
    await expect.poll(() => rack.length).toBeGreaterThan(0)
  })

  test('a post recovers from a failed load and supports editing and deleting', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('offline', 'comments'))
    await page.goto(post)
    await page.getByText('Retry loading comments').waitFor()
    await page.evaluate(() => sessionStorage.removeItem('offline'))
    await page.getByText('Retry loading comments').click()
    await expect(page.getByText('No comments yet.')).toBeVisible()
    await page.getByRole('button', { name: 'Like 0 total' }).click()
    await expect(page.getByText('Sign in with GitHub')).toBeFocused()
    await signIn(page)
    await page.getByRole('textbox', { name: 'Comment' }).fill('Hello')
    await page.getByText('Post comment', { exact: true }).click()
    await page.getByText('Edit', { exact: true }).click()
    await page.getByRole('textbox', { name: 'Edit comment' }).fill('Revised')
    await page.getByText('Save changes').click()
    await expect(page.getByText('Revised', { exact: true })).toBeVisible()
    page.once('dialog', dialog => dialog.accept())
    await page.getByText('Delete', { exact: true }).click()
    await expect(page.getByText('No comments yet.')).toBeVisible()
  })

  test('project likes retry, toggle and sign out', async ({ page }) => {
    await page.goto('/projects/homelab')
    const like = page.getByRole('button', { name: 'Like 0 total' })
    await like.click()
    await page.evaluate(() => sessionStorage.setItem('offline', 'likes'))
    await signIn(page)
    await page.getByText('Retry loading likes').waitFor()
    await page.evaluate(() => sessionStorage.removeItem('offline'))
    await page.getByText('Retry loading likes').click()
    await like.click()
    await page.getByRole('button', { name: 'Liked 1 total' }).click()
    await expect(like).toBeEnabled()
    await page.getByText('Sign out').click()
    await expect(page.getByText('Sign out')).toHaveCount(0)
  })

  test('the guestbook shows a saved entry', async ({ page }) => {
    await page.goto('/guestbook')
    await signIn(page)
    await page.getByRole('textbox', { name: 'Message' }).fill('Hello from the test')
    await page.getByText('Sign the guestbook', { exact: true }).click()
    await expect(page.getByText('Delete my entry')).toBeVisible()
  })
})
