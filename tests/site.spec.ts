import { readFile } from 'node:fs/promises'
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

test('the effects choice is remembered and the rack file is skipped when off', async ({ page }) => {
  const rackRequests: string[] = []
  page.on('request', req => { if (req.url().includes('RackScene')) rackRequests.push(req.url()) })
  const effects = page.getByRole('button', { name: 'Effects' })

  // A first visit starts with effects on.
  await page.goto('/')
  await expect(effects).toHaveAttribute('aria-pressed', 'true')

  // Off, reload: still off, and the rack was never requested.
  await effects.click()
  await expect(effects).toHaveAttribute('aria-pressed', 'false')
  rackRequests.length = 0
  await page.reload()
  await expect(effects).toHaveAttribute('aria-pressed', 'false')
  expect(rackRequests).toEqual([])

  // On, reload: still on.
  await effects.click()
  await page.reload()
  await expect(effects).toHaveAttribute('aria-pressed', 'true')
})

// A post or project opens on top of its list. Close both windows and use
// the index to check that the rest of the page still responds.
async function closeAndUseIndex(page: Page, list?: string) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alert')).toHaveCount(0)
  if (list) {
    await expect(page.getByRole('dialog', { name: list })).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('region', { name: 'Index' }).getByRole('link', { name: /About/ }).click()
  await expect(page.getByRole('dialog', { name: 'About' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
}

test('a missing guestbook file leaves the index usable', async ({ page }) => {
  await page.route('**/src/home/Guestbook.tsx*', route => route.abort())
  await page.goto('/guestbook')
  const guestbook = page.getByRole('dialog', { name: 'Guestbook' })
  await expect(guestbook.getByRole('alert')).toHaveText("Couldn't load the guestbook.")
  await expect(guestbook.getByRole('button', { name: 'Reload page' })).toBeVisible()
  await closeAndUseIndex(page)
})

test('a missing comments file leaves the post and likes usable', async ({ page }) => {
  await page.route('**/src/home/Comments.tsx*', route => route.abort())
  await page.goto(post)
  const article = page.getByRole('dialog', { name: /Separation of Repo/ })
  await expect(article.getByRole('alert')).toHaveText("Couldn't load comments.")
  await expect(article.getByRole('link', { name: /Read it on/ })).toBeVisible()
  await article.getByRole('button', { name: 'Like 0 total' }).click()
  await signIn(page)
  await article.getByRole('button', { name: 'Like 0 total' }).click()
  await expect(article.getByRole('button', { name: 'Liked 1 total' })).toBeVisible()
  await closeAndUseIndex(page, 'Writing')
})

test('a missing likes file leaves comments usable and Enter reloads the page', async ({ page }) => {
  await page.route('**/src/home/Likes.tsx*', route => route.abort(), { times: 1 })
  await page.goto(post)
  await expect(page.getByRole('alert')).toHaveText("Couldn't load likes.")
  await expect(page.getByText('No comments yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Reload page' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Like 0 total' })).toBeVisible()
  await expect(page).toHaveURL(post)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a missing guide file leaves the project list and index usable', async ({ page }) => {
  await page.route('**/src/content/AgentWorkflow.tsx*', route => route.abort())
  await page.goto('/projects/agent-workflow')
  const guide = page.getByRole('dialog', { name: 'How I work with AI' })
  await expect(guide.getByRole('alert')).toHaveText("Couldn't load the AI guide.")
  await expect(guide.getByRole('button', { name: 'Reload page' })).toBeVisible()
  await closeAndUseIndex(page, 'Projects')
})

test('a missing reader file offers a link back to the same place in the guide', async ({ page }) => {
  await page.route('**/src/content/AgentWorkflow.tsx*', route => route.abort(), { times: 1 })
  await page.goto('/projects/agent-workflow/read#labels')
  await expect(page.getByRole('alert')).toHaveText("Couldn't load the reader view.")
  await expect(page.getByRole('button', { name: 'Reload page' })).toBeVisible()
  await checkAccessibility(page)
  await page.getByRole('link', { name: /Back to the guide/ }).press('Enter')
  await expect(page).toHaveURL('/projects/agent-workflow#labels')
  await expect(page.getByRole('heading', { name: 'Labels', exact: true })).toBeFocused()
})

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

// Issue #33: the single-key shortcuts can be turned off, and that's remembered.
test('the single-key shortcuts can be turned off and on again', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  const toggle = shortcuts.getByRole('switch', { name: 'Single-key shortcuts' })
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await checkAccessibility(page)

  // Esc still closes the window; ?, 1-5 and "help" now do nothing.
  await page.keyboard.press('Escape')
  await expect(shortcuts).toHaveCount(0)
  await page.keyboard.press('?')
  await page.keyboard.press('3')
  await page.keyboard.type('help')
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Remembered after a reload; the [?] button still opens the window.
  await page.reload()
  await page.keyboard.press('3')
  await expect(page).toHaveURL('/')
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('?')
  await expect(shortcuts).toHaveCount(0)
  await page.keyboard.press('3')
  await expect(page).toHaveURL('/projects')
})

test('the shortcuts switch works when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  const toggle = page.getByRole('switch', { name: 'Single-key shortcuts' })
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await page.keyboard.press('3')
  await expect(page).toHaveURL('/')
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
  await expect(page.getByText('click a unit to open')).toBeHidden()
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

test('the AI walkthrough lets a reviewer explore each decision and open the runner', async ({ page }) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: /How I work with AI/ }).click()
  await expect(page).toHaveURL('/projects/agent-workflow')
  const walkthrough = page.getByRole('dialog', { name: 'How I work with AI' })
  const title = walkthrough.getByRole('heading', { name: 'How I work with AI' })
  await expect(title).toBeVisible()
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const contents = walkthrough.getByRole('navigation', { name: 'Guide contents' })
  await expect(walkthrough.getByText(/a computer, a GitHub account and one AI subscription/)).toBeVisible()
  await expect(walkthrough.getByText(/regular signup form/)).toBeVisible()
  await expect(walkthrough.getByText(/file the issue myself/)).toBeVisible()
  await contents.getByRole('button', { name: /The workflow/ }).click()
  await expect(walkthrough.getByText('What if both agents edit the same file?', { exact: true })).toBeVisible()
  await walkthrough.getByRole('link', { name: /Build & test/ }).press('Enter')
  await expect(walkthrough.getByRole('heading', { name: 'Build and test in a Git worktree' })).toBeFocused()
  await expect(walkthrough.locator('[data-anchor="run"]').locator('../..').locator('ol > li')).toHaveCount(6)
  await walkthrough.getByRole('link', { name: /06.*Review/ }).press('Enter')
  await expect(walkthrough.getByRole('heading', { name: /Review the diff and request changes/ })).toBeFocused()
  await expect(contents.getByRole('button', { name: /The workflow/ })).toHaveAttribute('aria-current', 'location')
  await contents.getByRole('button', { name: /What if/ }).click()
  // The jump moves focus to the chapter heading once the route updates.
  // Wait for it, or it can take focus from a choice the test just focused.
  await expect(walkthrough.getByRole('heading', { name: /What if…\?/ })).toBeFocused()
  for (const [choice, outcome] of [
    ['Nope, let’s try that again', 'Same issue → new PR'],
    ['That’s actually my fault', 'Update the issue → revisit the PR'],
    ['Oh, you know what would be cool?', 'New scope → new issue'],
    ['Well, CI isn’t happy', 'Read the failure → reproduce it'],
    ['Where’d my agent go?', 'agent:failed → inspect and retry'],
    ['Something else got merged', 'Clean rebase or needs-rebase'],
    ['Ship it!', 'Human merge → deployment checks'],
    ['Looks good, but can we change this?', 'Same issue → same PR'],
  ]) {
    const button = walkthrough.getByRole('button', { name: choice })
    await button.press('Enter')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(walkthrough.getByText(outcome, { exact: true })).toBeVisible()
  }
  await contents.getByRole('button', { name: /Under the hood/ }).click()
  await expect(walkthrough.getByRole('heading', { name: /Under the hood/ })).toBeFocused()
  await walkthrough.locator('summary').filter({ hasText: 'Queue & dispatch' }).click()
  await expect(walkthrough.getByRole('link', { name: 'View agent-runner on GitHub' }))
    .toHaveAttribute('href', 'https://github.com/andrewshowers/homelab/blob/main/roles/devbox/templates/agent-runner.j2')
  await walkthrough.getByRole('button', { name: 'model:<alias>' }).press('Enter')
  await expect(walkthrough.locator('[aria-live="polite"]').filter({ hasText: /configured model alias/ })).toBeVisible()
  await expect(walkthrough.getByRole('link', { name: '@showers-bot', exact: true })).toHaveAttribute('href', 'https://github.com/showers-bot')
  await expect(walkthrough.getByRole('link', { name: /Section B.3/ })).toHaveAttribute('href', /#3-account-requirements$/)
  await expect(contents.getByRole('button')).toHaveCount(5)
  await contents.getByRole('button', { name: /Open questions/ }).click()
  await expect(page).toHaveURL('/projects/agent-workflow#limitations')
  await expect(walkthrough.getByRole('heading', { name: 'Am I the bottleneck?' })).toBeVisible()
  await expect(walkthrough.getByRole('button', { name: 'Like 0 total' })).toBeVisible()
  await checkAccessibility(page)
})

test('the guide scales with the screen, in a window and maximized', async ({ page }) => {
  await page.setViewportSize({ width: 2500, height: 1360 })
  await page.goto('/projects/agent-workflow')
  const frame = page.getByRole('dialog', { name: 'How I work with AI' })
  const article = frame.locator('article')
  const centered = () => article.evaluate(el => {
    const rect = el.getBoundingClientRect()
    return Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 2
  })

  await expect(article).toHaveCSS('font-size', '17px')
  await expect(frame).toHaveCSS('width', '1200px')
  await expect.poll(() => frame.evaluate(el => Math.round(el.getBoundingClientRect().height))).toBe(1251)
  await frame.getByRole('button', { name: /Maximize/ }).click()
  await expect(article).toHaveCSS('font-size', '21px')
  await expect.poll(centered).toBe(true)
  await frame.getByRole('button', { name: /Restore/ }).click()
  await expect(article).toHaveCSS('font-size', '17px')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(frame).toHaveCSS('width', '1100px')
  await expect(article).toHaveCSS('font-size', '16px')
  await frame.getByRole('button', { name: /Maximize/ }).click()
  await expect.poll(centered).toBe(true)
  await expect(article).toHaveCSS('font-size', '19px')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(article).toHaveCSS('font-size', '17px')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(article).toHaveCSS('font-size', '15px')
})

test('Back returns to the handoff and the active workflow lists its steps', async ({ page }) => {
  await page.goto('/projects/agent-workflow')
  const handoff = page.getByRole('link', { name: /Build & test/ })
  await handoff.focus()
  await expect(handoff).toBeInViewport()
  await page.keyboard.press('Enter')
  const contents = page.getByRole('navigation', { name: 'Guide contents' })
  await expect(contents.getByRole('listitem')).toHaveCount(7)
  await expect(contents.getByRole('link', { name: 'Build and test' })).toHaveAttribute('aria-current', 'step')
  await expect(contents.getByRole('link', { name: /Reader view/ })).toHaveAttribute('href', '/projects/agent-workflow/read#run')
  await page.goBack()
  await expect(handoff).toBeInViewport()
  await expect(handoff).toBeFocused()
  await expect(contents.getByRole('listitem')).toHaveCount(0)
  await page.goForward()
  await contents.getByRole('link', { name: 'Review changes' }).click()
  await expect(page.getByRole('heading', { name: 'Review the diff and request changes' })).toBeFocused()
})

test('guide links and Markdown work in both reading modes', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text: string) => sessionStorage.setItem('clipboard', text) },
    })
  })
  await page.goto('/projects/agent-workflow#agent-runner')
  await expect(page.getByRole('link', { name: 'View agent-runner on GitHub' })).toBeInViewport()
  await page.goto('/projects/agent-workflow#labels')
  const labels = page.getByRole('heading', { name: 'Labels', exact: true })
  await expect(labels).toBeFocused()
  await expect(labels).toBeInViewport()
  await page.getByRole('button', { name: 'Copy link to Labels' }).click()
  const copied = () => page.evaluate(() => sessionStorage.getItem('clipboard'))
  await expect.poll(copied).toBe(page.url())
  await page.getByText(/TL;DR/).filter({ visible: true }).click()
  await page.getByRole('button', { name: 'Copy .md' }).click()
  const markdown = await copied()
  expect(markdown).toContain('Updated 19 December 2026')
  expect(markdown).toContain('## 02 / The workflow')
  expect(markdown).toContain('## 05 / Open questions')
  expect(markdown).toContain('[Rex]')
  expect(markdown).toContain('[`AGENTS.md`]')
  expect(markdown).toContain('### Build and test in a Git worktree')
  expect(markdown).toContain('Same issue → new PR')
  expect(markdown).toContain('effort:xhigh')
  expect(markdown).toContain('agent-runner.service.j2')
  expect(markdown).not.toMatch(/TL;DR|Copy link|undefined/)
  await expect(page.getByRole('link', { name: /Reader view/ })).toHaveAttribute('href', '/projects/agent-workflow/read#labels')
  await page.goto('/projects/agent-workflow/read#bottleneck')
  await expect(page.getByRole('heading', { name: 'Am I the bottleneck?' })).toBeFocused()
  await expect(page.getByText(/configured model alias/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy link to agent-runner', exact: true })).toBeVisible()
  await page.getByText('Contents', { exact: true }).click()
  const contents = page.getByRole('navigation', { name: 'Reader contents' })
  await expect(contents.getByRole('link')).toHaveCount(5)
  await contents.getByRole('link', { name: /Under the hood/ }).click()
  await expect(page.getByRole('heading', { name: 'Why does this work?' })).toBeFocused()
  await expect(page.getByRole('link', { name: /Interactive guide/ })).toHaveAttribute('href', '/projects/agent-workflow#architecture')
  await page.getByText(/TL;DR/).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download .md' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('agent-workflow.md')
  expect(await readFile(await file.path(), 'utf8')).toBe(markdown)
  await checkAccessibility(page)
})

// Signs in by email and returns the computed font size of each form field:
// the email box, the code box, then the guestbook name and message boxes.
async function fieldSizes(page: Page) {
  const size = (locator: ReturnType<Page['getByLabel']>) =>
    locator.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  const sizes: number[] = []

  await page.goto('/guestbook')
  const email = page.getByLabel('Or sign in with email')
  sizes.push(await size(email))
  await email.fill('reader@example.com')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  const code = page.getByLabel('Code', { exact: true })
  sizes.push(await size(code))
  await code.fill('123456')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  sizes.push(await size(page.getByRole('textbox', { name: 'Name' })))
  sizes.push(await size(page.getByRole('textbox', { name: 'Message' })))
  return sizes
}

// Buttons that remove themselves must hand keyboard focus on (issue #31).
test('signing in by email and editing comments keep keyboard focus', async ({ page }) => {
  await page.goto(post)
  const email = page.getByRole('textbox', { name: 'Or sign in with email' })
  const heading = page.getByRole('heading', { name: /^Comments/ })
  await expect(page.getByText('No comments yet.')).toBeVisible()
  // Nothing grabs focus when the page loads.
  await expect(email).not.toBeFocused()
  await expect(heading).not.toBeFocused()

  // Email me a code → the code field, with the "We sent a code" line read out.
  await email.fill('reader@example.com')
  await page.getByRole('button', { name: 'Email me a code' }).press('Enter')
  const code = page.getByRole('textbox', { name: 'Code', exact: true })
  await expect(code).toBeFocused()
  await expect(code).toHaveAccessibleDescription(/We sent a code to reader@example\.com/)
  // Use a different email → back to the email field.
  await page.getByRole('button', { name: 'Use a different email' }).press('Enter')
  await expect(email).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(code).toBeFocused()
  await page.keyboard.type('123456')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Signed in as @reader.', { exact: false })).toBeVisible()

  const message = page.getByRole('textbox', { name: 'Comment', exact: true })
  const postButton = page.getByRole('button', { name: 'Post comment' })
  for (const text of ['First', 'Second']) {
    await message.fill(text)
    await postButton.press('Enter')
    await expect(page.getByText(text, { exact: true })).toBeVisible()
  }
  // Each button's name says which comment it's for.
  const editFirst = page.getByRole('button', { name: 'Edit comment: First', exact: true })
  await expect(page.getByRole('button', { name: 'Edit comment: Second', exact: true })).toBeVisible()

  // Edit → the text box. Cancel → back to that comment's Edit button.
  await editFirst.press('Enter')
  const editBox = page.getByRole('textbox', { name: 'Edit comment', exact: true })
  await expect(editBox).toBeFocused()
  await page.getByRole('button', { name: 'Cancel' }).press('Enter')
  await expect(editFirst).toBeFocused()

  // Save changes → back to the Edit button, now named for the new text.
  await page.keyboard.press('Enter')
  await expect(editBox).toBeFocused()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('First, revised')
  await page.getByRole('button', { name: 'Save changes' }).press('Enter')
  const editRevised = page.getByRole('button', { name: 'Edit comment: First, revised', exact: true })
  await expect(editRevised).toBeFocused()

  // Delete → the Comments heading, since the comment is gone.
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Delete comment: First, revised', exact: true }).press('Enter')
  await expect(page.getByText('First, revised', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Comments (1)' })).toBeFocused()
  await checkAccessibility(page)
})

test('a short desktop keeps the desktop controls and layout', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.getByRole('button', { name: 'Effects' }).click()
  await expect(page.locator('.home-layout')).toHaveCSS('display', 'flex')
})

// Press Esc until every window is closed. Each press closes the top one.
async function closeWithEsc(page: Page) {
  const windows = page.getByRole('dialog')
  for (let open = await windows.count(); open > 0; open--) {
    await page.keyboard.press('Escape')
    await expect(windows).toHaveCount(open - 1)
  }
}

// Reopen a window from the index, the way a visitor would after closing it.
async function reopen(page: Page, section: RegExp, item?: RegExp) {
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('.rack-index').getByRole('link', { name: section }).click()
  if (item) await page.getByRole('dialog').getByRole('link', { name: item }).click()
}

test('a half-written comment survives Esc and a background click', async ({ page }) => {
  await page.goto(post)
  await signIn(page)
  const comment = page.getByRole('textbox', { name: 'Comment' })
  await comment.fill('Half a thought')

  // Esc from inside the box still closes the windows, one at a time.
  await expect(comment).toBeFocused()
  await closeWithEsc(page)
  await reopen(page, /Writing/, /Separation of Repo/)
  await expect(comment).toHaveValue('Half a thought')

  // Clicking the page behind the windows closes them too.
  await page.locator('footer').click({ position: { x: 4, y: 4 } })
  await page.locator('footer').click({ position: { x: 4, y: 4 } })
  await reopen(page, /Writing/, /Separation of Repo/)
  await expect(comment).toHaveValue('Half a thought')

  // A comment draft belongs to its post, not to the guestbook.
  await closeWithEsc(page)
  await reopen(page, /Guestbook/)
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('')

  // Posting empties the box, and it stays empty after closing.
  await closeWithEsc(page)
  await reopen(page, /Writing/, /Separation of Repo/)
  await comment.fill('A whole thought')
  await page.getByText('Post comment', { exact: true }).click()
  await expect(page.getByText('A whole thought', { exact: true })).toBeVisible()
  await expect(comment).toHaveValue('')
  await closeWithEsc(page)
  await reopen(page, /Writing/, /Separation of Repo/)
  await expect(comment).toHaveValue('')
})

test('an unsaved edit comes back until Cancel, and signing out forgets drafts', async ({ page }) => {
  await page.goto(post)
  await signIn(page)
  await page.getByRole('textbox', { name: 'Comment' }).fill('First')
  await page.getByText('Post comment', { exact: true }).click()
  await page.getByText('Edit', { exact: true }).click()
  const edit = page.getByRole('textbox', { name: 'Edit comment' })
  await edit.fill('First, revised')

  await closeWithEsc(page)
  await reopen(page, /Writing/, /Separation of Repo/)
  await expect(edit).toHaveValue('First, revised')

  // Cancel gives up the edit for good.
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByText('Edit', { exact: true }).click()
  await expect(edit).toHaveValue('First')
  await page.getByRole('button', { name: 'Cancel' }).click()

  // A new comment's draft is gone after signing out and back in.
  await page.getByRole('textbox', { name: 'Comment' }).fill('Not sent')
  await page.getByText('Sign out').click()
  await signIn(page)
  await expect(page.getByRole('textbox', { name: 'Comment' })).toHaveValue('')
})

test('a direct account switch clears drafts even with the form closed', async ({ page }) => {
  await page.goto(post)
  await signIn(page)
  const comment = page.getByRole('textbox', { name: 'Comment' })
  await comment.fill('Private draft')
  await closeWithEsc(page)
  await page.evaluate(() => window.dispatchEvent(new Event('switch-account')))
  await reopen(page, /Writing/, /Separation of Repo/)
  await expect(page.getByText('Signed in as @another.')).toBeVisible()
  await expect(comment).toHaveValue('')
  await page.getByText('Sign out').click()
  await signIn(page)
  await expect(comment).toHaveValue('')
})

test('a half-written guestbook message survives closing the window', async ({ page }) => {
  await page.goto('/guestbook')
  await signIn(page)
  const message = page.getByRole('textbox', { name: 'Message' })
  await message.fill('Hello, half')
  await page.getByRole('button', { name: 'Close Guestbook' }).click()
  await reopen(page, /Guestbook/)
  await expect(message).toHaveValue('Hello, half')

  await page.locator('footer').click({ position: { x: 4, y: 4 } })
  await reopen(page, /Guestbook/)
  await expect(message).toHaveValue('Hello, half')
  await page.getByText('Sign the guestbook', { exact: true }).click()
  await expect(page.getByText('Delete my entry')).toBeVisible()
  await expect(page.getByRole('listitem').getByText('Hello, half')).toBeVisible()

  // Signing out forgets an unsaved change to the entry.
  await message.fill('Hello, changed')
  await page.getByText('Sign out').click()
  await signIn(page)
  await expect(message).toHaveValue('Hello, half')
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the shortcuts switch stays reachable on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Keyboard shortcuts' })
    const toggle = page.getByRole('switch', { name: 'Single-key shortcuts' })
    await button.tap()
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await page.reload()
    await expect(button).toBeInViewport({ ratio: 1 })
    await button.tap()
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await checkAccessibility(page)
  })

  test('the intro stays put when Esc is pressed', async ({ page }) => {
    await introStaysPut(page)
  })

  test('the closed index fits common phone screens', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [[320, 640], [375, 667], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height })
      expect(await scrolls(page), width + '×' + height).toBe(false)
      const links = page.locator('.rack-index a')
      await expect(links).toHaveCount(5)
      for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 })
      await expect(page.locator('footer')).toBeInViewport({ ratio: 1 })
    }
  })

  test('short screens can still scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 420 })
    await page.goto('/')
    expect(await scrolls(page)).toBe(true)
  })

  test('the workflow fits a narrow phone at its shared URL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/projects/agent-workflow')
    const picker = page.getByRole('combobox', { name: 'Jump to' })
    await picker.selectOption({ label: '06 / Review changes' })
    await expect(page.getByRole('link', { name: /Read this section/ })).toHaveAttribute('href', '/projects/agent-workflow/read#review')
    await picker.selectOption({ label: '05 / Open questions' })
    await expect(page.getByRole('heading', { name: /still figuring out/ })).toBeInViewport()
    await picker.selectOption({ label: '04 / Under the hood' })
    await page.locator('summary').filter({ hasText: 'agent-runner.service' }).tap()
    await expect(page.getByRole('link', { name: 'View agent-runner.service on GitHub' })).toBeInViewport()
    await picker.selectOption({ label: '03 / What if…?' })
    await page.getByRole('button', { name: 'Nope, let’s try that again' }).tap()
    await expect(page.locator('article [aria-atomic="true"]')).toBeInViewport({ ratio: 0.99 })
    await expect(page.getByText('Same issue → new PR', { exact: true })).toBeInViewport()
    const region = page.getByRole('region', { name: 'How I work with AI' })
    expect(await region.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await checkAccessibility(page)
    await page.getByRole('link', { name: /Read this section/ }).tap()
    await expect(page).toHaveURL('/projects/agent-workflow/read#decisions')
    await expect(page.getByRole('heading', { name: /quite as planned/ })).toBeInViewport()
    const targets = await new AxeBuilder({ page }).withRules(['target-size']).analyze()
    expect(targets.violations.map(v => v.nodes.map(n => n.target))).toEqual([])
  })

  test('Save-Data keeps the rack opt-in across rotation and navigation', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
    })
    const rack: string[] = []
    page.on('request', request => {
      if (/RackScene|\/three[.]/.test(request.url())) rack.push(request.url())
    })
    await page.goto('/')
    await page.setViewportSize({ width: 844, height: 390 })
    const writing = page.getByRole('link', { name: /Writing/ })
    await expect(page.getByRole('button', { name: 'Effects' })).toBeHidden()
    await writing.tap()
    const dialog = page.getByRole('dialog', { name: 'Writing' })
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog).toHaveCSS('width', '844px')
    await expect(dialog).toHaveCSS('height', '390px')
    await page.setViewportSize({ width: 390, height: 844 })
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
    await page.getByRole('button', { name: 'Show the live rack' }).tap()
    await expect.poll(() => rack.length).toBeGreaterThan(0)
  })

  for (const [table, path] of [['comments', post], ['guestbook', '/guestbook']]) {
    const common = { item_id: post.slice(1), created_at: '2026-12-01', name: 'Andrew Showers' }
    const messages = [
      { ...common, id: 1, user_id: 'reader', message: 'Same name' },
      { ...common, id: 2, user_id: 'owner', message: 'From the owner' },
      { ...common, id: 3, user_id: 'other', name: 'Andrew Showers [author]', message: 'Typed badge' },
    ]

    async function openMessages(page: Page, state: string) {
      const rows = messages.map(row => ({ ...row, is_owner: state !== 'unset' && row.user_id === 'owner' }))
      await page.addInitScript(({ rows, state }) => {
        sessionStorage.setItem('tables', JSON.stringify(rows))
        if (state === 'offline') sessionStorage.setItem('badgeOffline', 'yes')
      }, { rows: { [table]: rows }, state })
      await page.goto(path)
    }

    test(`only the owner's message has a badge in ${table}`, async ({ page }) => {
      await openMessages(page, 'set')
      const badge = page.getByRole('img', { name: 'Site owner' })
      await expect(page.getByRole('listitem').getByText('Andrew Showers', { exact: true })).toHaveCount(2)
      await expect(page.getByText('Andrew Showers [author]', { exact: true })).toBeVisible()
      await expect(badge).toHaveCount(1)
      const owner = page.getByRole('listitem').filter({ hasText: 'From the owner' })
      await expect(owner.locator(badge)).toBeVisible()
      await expect(badge).toHaveText('author')
      await checkAccessibility(page)
    })

    for (const state of ['unset', 'offline']) {
      test(`messages load without badges in ${table} when the owner is ${state}`, async ({ page }) => {
        await openMessages(page, state)
        await expect(page.getByText('From the owner', { exact: true })).toBeVisible()
        await expect(page.getByRole('img', { name: 'Site owner' })).toHaveCount(0)
        await expect(page.getByRole('alert')).toHaveCount(0)
      })
    }
  }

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

  test('the comment limit explains the wait and keeps the draft for a retry', async ({ page }) => {
    await page.goto(post)
    await signIn(page)
    await page.evaluate(() => sessionStorage.setItem('commentLimit', 'true'))
    const name = page.getByRole('textbox', { name: 'Name' })
    const comment = page.getByRole('textbox', { name: 'Comment' })
    const submit = page.getByRole('button', { name: 'Post comment' })
    await name.fill('Sam')
    await comment.fill('Thanks for the walkthrough!')
    await submit.click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('5 comments in the last 10 minutes')
    await expect(alert).toBeInViewport()
    await expect(name).toHaveValue('Sam')
    await expect(comment).toHaveValue('Thanks for the walkthrough!')

    await page.evaluate(() => sessionStorage.removeItem('commentLimit'))
    await submit.click()
    await expect(alert).toHaveCount(0)
    await expect(comment).toHaveValue('')
    await expect(page.getByText('Thanks for the walkthrough!', { exact: true })).toBeVisible()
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

  test('the guestbook waits for entries and recovers from load and save errors', async ({ page }) => {
    const message = page.getByRole('textbox', { name: 'Message' })
    const retry = page.getByText('Retry loading entries')
    const sign = page.getByText('Sign the guestbook', { exact: true })
    const log = page.getByRole('heading', { name: /Visitor log/ })
    await page.goto('/guestbook')
    await signIn(page)
    await message.fill('Hello from the test')

    await page.evaluate(() => sessionStorage.setItem('offline', 'guestbook'))
    await sign.click()
    await expect(page.getByRole('alert')).toHaveText("Couldn't save your entry. Try again.")
    await expect(retry).toHaveCount(0)
    await expect(message).toHaveValue('Hello from the test')

    await page.evaluate(() => sessionStorage.removeItem('offline'))
    await sign.click()
    await expect(page.getByRole('status')).toHaveText('Entry saved.')
    await expect(log).toBeFocused()
    await expect(page.getByText('Delete my entry')).toBeVisible()

    // Reopen without reloading the page so the test database keeps the entry.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.evaluate(() => sessionStorage.setItem('offline', 'guestbook'))
    await page.getByRole('link', { name: /Guestbook/ }).click()
    await expect(retry).toBeVisible()
    await expect(page.getByText('Sign out')).toBeVisible()
    await expect(message).toHaveCount(0)
    await expect(sign).toHaveCount(0)

    await page.evaluate(() => sessionStorage.removeItem('offline'))
    await retry.click()
    await expect(message).toHaveValue('Hello from the test')
    await message.fill('Revised')
    await page.getByText('Save changes').click()
    await expect(page.getByRole('status')).toHaveText('Entry saved.')
    await expect(page.getByRole('listitem').filter({ hasText: 'Revised' })).toBeVisible()
    await expect(log).toBeFocused()

    page.once('dialog', dialog => dialog.accept())
    await page.getByText('Delete my entry').click()
    await expect(page.getByRole('status')).toHaveText('Entry deleted.')
    await expect(log).toBeFocused()
    await expect(message).toHaveValue('')
    await expect(sign).toBeVisible()
  })

  test('form fields use at least 16px text so iPhones do not zoom in', async ({ page }) => {
    for (const size of await fieldSizes(page)) expect(size).toBeGreaterThanOrEqual(16)
    // Zooming stays allowed.
    await page.goto('/')
    const viewport = await page.locator('meta[name=viewport]').getAttribute('content')
    expect(viewport).not.toMatch(/maximum-scale|user-scalable/)
  })
})

test.describe('phone held sideways (wider than 768px, touch)', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true })

  test('form fields still use at least 16px text', async ({ page }) => {
    for (const size of await fieldSizes(page)) expect(size).toBeGreaterThanOrEqual(16)
  })
})

test.describe('desktop with a mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('form fields use 14px text', async ({ page }) => {
    for (const size of await fieldSizes(page)) expect(size).toBe(14)
  })
})
