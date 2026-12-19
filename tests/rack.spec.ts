import { expect, test } from '@playwright/test'
import { rackMotion } from '../src/home/rackMotion.ts'

test('a flick coasts, a slow turn settles, and idle return takes the short route', () => {
  const motion = rackMotion(false, false)
  motion.tick(0, 16, false)
  motion.tick(1100, 16, false)
  const home = motion.yaw
  motion.grab(1200)
  motion.drag(0.4, 1250)
  motion.release(1250, true)
  motion.tick(1266, 16, false)
  expect(motion.yaw).toBeGreaterThan(0.4)

  const turn = Math.PI * 2
  motion.grab(1300)
  motion.drag(turn + 0.04, 1500)
  motion.release(1700, true)
  motion.tick(1950, 16, false)
  expect(motion.yaw).toBeCloseTo(turn)
  motion.tick(10800, 16, false)
  motion.tick(11600, 16, false)
  expect(motion.yaw).toBeCloseTo(turn + home / 2)
  motion.touch(11700)
  motion.tick(12500, 16, false)
  expect(motion.yaw).toBeCloseTo(turn + home / 2)
  motion.tick(12600, 16, true)
  motion.tick(13300, 16, true)
  expect(motion.yaw).toBeCloseTo(turn + home)
})

test('reduced motion keeps the chosen view until reset or navigation', () => {
  const motion = rackMotion(true, false)
  const home = motion.yaw
  motion.grab(0)
  motion.drag(-3.12, 50)
  motion.release(50, true)
  motion.tick(30000, 16, false)
  expect(motion.yaw).toBe(-3.12)
  motion.tick(30001, 16, true)
  expect(motion.yaw).toBeCloseTo(home)
})

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, reducedMotion: 'reduce' })

test.describe('rack in the browser', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin !== baseURL) return route.abort()
      return route.continue()
    })
    await page.goto('/')
  })

  test('dragging across a unit and clicking the back never navigate', async ({ page }) => {
    const canvas = page.locator('[data-ready] canvas')
    await expect(canvas).toBeVisible()
    const { x, y, width, height } = (await canvas.boundingBox())!
    const middle = y + height * 0.43
    await page.mouse.move(x + width * 0.46, middle)
    await expect(canvas).toHaveCSS('cursor', 'pointer')
    await page.mouse.down()
    await page.mouse.move(x + width * 0.48, middle, { steps: 3 })
    await page.mouse.up()
    await expect(page).toHaveURL('/')
    await expect(page.getByText('[reset view]')).toBeVisible()

    const right = page.getByRole('button', { name: 'Rotate right' })
    await right.focus()
    await right.press('Enter')
    await right.press('Enter')
    await expect(page.getByRole('navigation', { name: 'Rack' })).toHaveCount(0)
    await page.mouse.click(x + width * 0.46, middle)
    await expect(page).toHaveURL('/')
    await page.getByText('[reset view]').click()
    await expect(page.getByRole('navigation', { name: 'Rack' })).toBeVisible()
    await page.mouse.click(x + width * 0.46, middle)
    await expect(page).toHaveURL('/projects')
    await expect(page.getByRole('dialog', { name: 'Projects' })).toBeVisible()
  })

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('swiping the phone preview turns the rack without opening a section', async ({ page }) => {
      await page.getByText('How the rack works').click()
      const canvas = page.locator('[data-ready] canvas')
      await expect(canvas).toBeVisible()
      await expect(page.getByText('swipe to rotate')).toBeVisible()
      await canvas.scrollIntoViewIfNeeded()
      await expect(canvas).toHaveCSS('touch-action', 'pan-y')
      const { x, y } = (await canvas.boundingBox())!
      const client = await page.context().newCDPSession(page)
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 265, y: y + 150 }] })
      for (const offset of [215, 160, 100, 45]) {
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + offset, y: y + 150 }] })
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(page.getByText('[reset view]')).toBeVisible()
      await expect(page).toHaveURL('/')
    })
  })
})
