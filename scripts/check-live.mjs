// Read the guestbook as a visitor would. Don't print any entries in CI.
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const entries = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/rest/v1/guestbook_messages' && response.request().method() === 'GET')
  const [home, data] = await Promise.all([page.goto('https://hello.showers.dev/guestbook'), entries])
  if (!home.ok() || !data.ok()) throw Error(`Page HTTP ${home.status()}, guestbook HTTP ${data.status()}`)
  if (!Array.isArray(await data.json())) throw Error('Expected a list of entries')
  await page.getByRole('button', { name: 'Sign in with GitHub' }).waitFor()
  console.log('The guestbook opened and loaded its entries.')
} finally {
  await browser.close()
}
