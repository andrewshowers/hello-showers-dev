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

test('the guide scales with the screen and previews each window mode independently', async ({ page }) => {
  await page.setViewportSize({ width: 2500, height: 1360 })
  await page.goto('/projects/agent-workflow')
  const frame = page.getByRole('dialog', { name: 'How I work with AI' })
  const article = frame.locator('article')
  const layout = frame.getByRole('button', { name: 'Layout' })
  const controls = page.getByRole('complementary', { name: 'Guide layout' })
  const centered = () => article.evaluate(el => {
    const rect = el.getBoundingClientRect()
    return Math.abs(rect.x + rect.width / 2 - innerWidth / 2) < 2
  })

  await expect(article).toHaveCSS('font-size', '17px')
  await expect(frame).toHaveCSS('width', '1200px')
  await expect.poll(() => frame.evaluate(el => Math.round(el.getBoundingClientRect().height))).toBe(1251)
  await layout.click()
  await expect(controls.getByLabel('Window width')).toBeFocused()
  await controls.getByLabel('Window width').fill('1280')
  await controls.getByLabel('Window height').fill('80')
  await controls.getByLabel('Body size').fill('18')
  await expect(frame).toHaveCSS('width', '1280px')
  await expect(frame).toHaveCSS('height', '1088px')
  await expect(article).toHaveCSS('font-size', '18px')
  await frame.getByRole('button', { name: /Maximize/ }).click()
  await expect(article).toHaveCSS('font-size', '21px')
  await expect.poll(centered).toBe(true)
  // Font metrics vary by platform even at the same text width.
  await expect(controls.locator('output')).toHaveText(/896px · ~(6[5-9]|7[0-5]) characters\/line/)
  await controls.getByLabel('Center').selectOption('Whole layout')
  await expect.poll(centered).toBe(false)
  await controls.getByLabel('Max text width').fill('720')
  await controls.getByLabel('Sidebar width').fill('224')
  await controls.getByLabel('Line height').fill('1.6')
  await expect(controls.locator('output')).toContainText('720px')
  await expect(article).toHaveCSS('line-height', '33.6px')
  await expect(frame.getByRole('navigation')).toHaveCSS('width', '224px')
  await controls.getByText('Reset this layout').click()
  await expect.poll(centered).toBe(true)
  await page.keyboard.press('Escape')
  await expect(layout).toBeFocused()
  await expect(controls).toHaveCount(0)
  await frame.getByRole('button', { name: /Restore/ }).click()
  await expect(article).toHaveCSS('font-size', '18px')
  await layout.click()
  await controls.getByText('Reset this layout').click()
  await layout.click()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(frame).toHaveCSS('width', '1100px')
  await expect(article).toHaveCSS('font-size', '16px')
  await frame.getByRole('button', { name: /Maximize/ }).click()
  await expect.poll(centered).toBe(true)
  await expect(article).toHaveCSS('font-size', '19px')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(article).toHaveCSS('font-size', '17px')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(layout).toHaveCount(0)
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

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('the intro stays put when Esc is pressed', async ({ page }) => {
    await introStaysPut(page)
  })

  test('the page still scrolls', async ({ page }) => {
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

const personalGuide = '/projects/agent-workflow-personalized'

test('personal guide links to steps, chapters and the guestbook', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(personalGuide)
  const guide = page.getByRole('dialog', { name: /Personal draft/ })
  await guide.getByRole('link', { name: /My devbox/ }).click()
  await expect(page).toHaveURL(personalGuide + '#pickup')
  await expect(guide.getByRole('heading', { name: /So how does my server/ })).toBeFocused()
  await guide.getByRole('navigation').getByRole('button', { name: /What if/ }).click()
  await expect(page).toHaveURL(personalGuide + '#decisions')
  await guide.getByRole('button', { name: 'Where’d my agent go?' }).click()
  await expect(guide.getByRole('heading', { name: 'agent:failed → inspect and retry' })).toBeVisible()
  await checkAccessibility(page)
  await guide.getByRole('navigation').getByRole('button', { name: /Lessons learned/ }).click()
  await page.reload()
  await expect(guide.getByRole('heading', { name: /learned the hard way/ })).toBeInViewport()
  await guide.getByRole('link', { name: /Come say hi/ }).click()
  await expect(page).toHaveURL('/guestbook')
})

test('comparison matches chapters and remembers independent picks on this browser', async ({ page }) => {
  await page.goto('/projects/agent-workflow')
  await page.getByRole('link', { name: /Compare drafts/ }).click()
  const original = page.getByRole('region', { name: 'Original' })
  const draft = page.getByRole('region', { name: 'Personal' })
  await expect(original.getByText(/Most of the time/)).toBeInViewport()
  await expect(draft.getByText(/pretty cool/)).toBeInViewport()
  const pick = page.getByRole('combobox', { name: 'My pick' })
  await pick.selectOption('Mix both')
  await original.getByRole('button', { name: /Build & test/ }).click()
  await expect(draft.getByRole('heading', { name: /both agents edit/ })).toBeInViewport()
  await expect(original.getByRole('heading', { name: /Implementation/ })).toBeInViewport()
  await expect(pick).toHaveValue('')
  await pick.selectOption('Personal')
  await page.reload()
  await expect(pick).toHaveValue('Personal')
  await page.getByRole('combobox', { name: 'Chapter' }).selectOption('overview')
  await expect(pick).toHaveValue('Mix both')
  await checkAccessibility(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.getByRole('button', { name: 'Show Personal' }).click()
  await expect(draft).toBeVisible()
  await expect(original).toBeHidden()
  expect(await draft.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})
