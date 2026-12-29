import { expect, test } from '@playwright/test'
import { drawerMotion, rackMotion } from '../src/home/rackMotion.ts'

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
  // Stay put for twelve seconds after release. Pointer movement can
  // interrupt the 2.4 second trip home, even halfway through it.
  motion.tick(12000, 16, false)
  motion.tick(13699, 16, false)
  expect(motion.yaw).toBeCloseTo(turn)
  motion.tick(13700, 16, false)
  motion.tick(14900, 16, false)
  expect(motion.yaw).toBeCloseTo(turn + home / 2)
  motion.touch(14900)
  motion.tick(16100, 16, false)
  expect(motion.yaw).toBeCloseTo(turn + home / 2)
  motion.tick(16200, 16, true)
  motion.tick(17100, 16, true)
  expect(motion.yaw).toBeCloseTo(turn + home)
})

test('section selection gives the rack longer to turn from the back', () => {
  const motion = rackMotion(false, true)
  const home = motion.yaw
  motion.grab(0)
  motion.drag(home + Math.PI, 100)
  motion.release(200, true)
  motion.tick(200, 16, true)
  motion.tick(850, 16, true)
  expect(Math.abs(motion.yaw - home)).toBeCloseTo(Math.PI / 2)
  motion.tick(1500, 16, true)
  expect(motion.yaw).toBeCloseTo(home)
})

test('drawers ease out, reverse in place and respect reduced motion', () => {
  const slide = drawerMotion(false)
  expect(slide(true, 0)).toBe(0)
  expect(slide(true, 100)).toBeLessThan(0.1)
  expect(slide(true, 280)).toBeCloseTo(0.5)
  expect(slide(false, 280)).toBeCloseTo(0.5)
  expect(slide(false, 700)).toBe(0)
  expect(slide(true, 800)).toBe(0)
  expect(slide(true, 1360)).toBe(1)
  const instant = drawerMotion(true)
  expect(instant(true, 0)).toBe(1)
  expect(instant(false, 1)).toBe(0)
})

test('a fast flick travels farther without changing slow drags or a held release', () => {
  function coast(distance: number, pause = 0) {
    const motion = rackMotion(false, true)
    const target = motion.yaw + distance
    motion.grab(0)
    motion.drag(target, 100)
    expect(motion.yaw).toBeCloseTo(target)
    motion.release(100 + pause, true)
    for (let t = 16; t <= 2000; t += 16) motion.tick(100 + pause + t, 16, false)
    return (motion.yaw - target) * 180 / Math.PI
  }

  expect(coast(0.12)).toBeLessThan(6)
  expect(coast(1.5)).toBeGreaterThan(100)
  expect(coast(1.5)).toBeLessThan(110)
  expect(coast(-1.5)).toBeCloseTo(-coast(1.5))
  expect(coast(1.5, 120)).toBeCloseTo(0)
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

  test('the note survives hover and stays dismissed after opening a rack unit', async ({ page }) => {
    const tip = page.getByText('drag to rotate')
    const rack = page.getByRole('navigation', { name: 'Rack' })
    const about = rack.getByRole('link', { name: 'About' })
    await about.hover()
    await expect(tip).toBeVisible()
    await about.click()
    await expect(page).toHaveURL('/about')
    await expect(page.getByRole('dialog', { name: 'About' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL('/')
    await expect(tip).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Rotate left' })).toBeVisible()
    await expect(tip).toHaveCount(0)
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
    await expect(page.getByText('drag to rotate')).toHaveCount(0)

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

    test('the guide and Experiment control the same index rack', async ({ page }) => {
      const canvas = page.locator('.index-layout [data-ready] canvas')
      await expect(canvas).toBeVisible()
      const original = await canvas.elementHandle()
      await page.getByText('How the rack works').tap()
      await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'true')
      await page.getByText('Experiment', { exact: true }).tap()
      await expect(page.getByRole('button', { name: 'ASCII', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('canvas')).toHaveCount(1)
      await page.getByRole('button', { name: 'Original look' }).tap()
      await expect(canvas).toBeInViewport({ ratio: 1 })
      expect(await original!.evaluate(node => node.isConnected)).toBe(true)
    })

    test('scrolling near the index loads the rack without moving the links', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 160 })
      // Simulate a longer introduction to put the index beyond the preload margin.
      await page.route('/', async route => {
        const response = await route.fetch()
        const body = (await response.text()).replace('</head>', '<style>main { min-height: 500px }</style></head>')
        await route.fulfill({ response, body })
      })
      await page.waitForLoadState('networkidle')
      const requests: string[] = []
      page.on('request', request => {
        if (request.url().includes('RackScene')) requests.push(request.url())
      })
      await page.reload()
      const panel = page.locator('.mobile-unit').first()
      await expect(panel).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const index = page.locator('.rack-index')
      const positions = () => index.locator('a').evaluateAll(links => links.map(link => link.getBoundingClientRect().top + scrollY))
      const before = await positions()
      expect(requests).toEqual([])
      await index.scrollIntoViewIfNeeded()
      await expect(page.locator('[data-ready] canvas')).toBeVisible()
      await expect(panel).toBeHidden()
      expect(await positions()).toEqual(before)
      expect(requests.length).toBeGreaterThan(0)
    })

    test('missing WebGL leaves the CSS rack visible', async ({ page }) => {
      await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
          apply(target, canvas, args) {
            return args[0].startsWith('webgl') ? null : Reflect.apply(target, canvas, args)
          },
        })
      })
      const failed = page.waitForEvent('console', msg => msg.text().includes('The rack could not be drawn'))
      await page.reload()
      await failed
      await expect(page.getByText('How the rack works')).toBeHidden()
      await expect(page.locator('.mobile-unit').first()).toBeVisible()
    })

    test('a failed download leaves the CSS panels and links working', async ({ page }) => {
      await page.route('**/RackScene*', route => route.abort())
      const failed = page.waitForEvent('console', msg => msg.text().includes('The rack could not be drawn'))
      await page.reload()
      await failed
      await expect(page.getByText('How the rack works')).toBeHidden()
      await expect(page.locator('.mobile-unit').first()).toBeVisible()
      await page.getByRole('link', { name: /Projects/ }).tap()
      await expect(page.getByRole('dialog', { name: 'Projects' })).toBeVisible()
    })

    test('portrait links sit on the rack and remain usable after rotation', async ({ page }) => {
      const canvas = page.locator('[data-ready] canvas')
      await expect(canvas).toBeVisible()
      for (const [width, height] of [[320, 640], [375, 667], [390, 844]]) {
        await page.setViewportSize({ width, height })
        // CSS resizes the links immediately. RackScene resizes its canvas
        // on the animation frame after ResizeObserver reports the new size.
        await expect.poll(() => canvas.evaluate(el => {
          const frame = el.parentElement!
          return el.clientWidth === frame.clientWidth && el.clientHeight === frame.clientHeight
        })).toBe(true)
        const rack = (await canvas.boundingBox())!
        const plates = page.locator('.unit-title')
        await expect(plates).toHaveCount(5)
        let bottom = rack.y
        for (const plate of await plates.all()) {
          const box = (await plate.boundingBox())!
          expect(box.height).toBeGreaterThanOrEqual(44)
          expect(box.y).toBeGreaterThanOrEqual(bottom)
          expect(box.x).toBeGreaterThanOrEqual(rack.x)
          expect(box.x + box.width).toBeLessThanOrEqual(rack.x + rack.width)
          bottom = box.y + box.height
        }
        expect(bottom).toBeLessThanOrEqual(rack.y + rack.height)
      }
      await page.getByRole('button', { name: 'Rotate right' }).tap()
      await expect(page.getByText('[reset view]')).toBeVisible()
      await page.getByRole('link', { name: /Writing/ }).tap()
      await expect(page.getByRole('dialog', { name: 'Writing' })).toBeVisible()
    })

    test('a section stays full screen through rotation with one live rack', async ({ page }) => {
      const canvas = page.locator('[data-ready] canvas')
      await expect(canvas).toBeVisible()
      await page.getByRole('link', { name: /Writing/ }).tap()
      const dialog = page.getByRole('dialog', { name: 'Writing' })
      for (const [width, height] of [[844, 390], [390, 844]]) {
        await page.setViewportSize({ width, height })
        await expect(dialog).toHaveAttribute('aria-modal', 'true')
        await expect(dialog).toHaveCSS('width', width + 'px')
        await expect(dialog).toHaveCSS('height', height + 'px')
        await expect(page.locator('canvas')).toHaveCount(1)
      }
      await dialog.getByRole('button', { name: /Close/ }).tap()
      await expect(dialog).toHaveCount(0)
      await expect(canvas).toBeInViewport()
    })

    test('a tap opens a unit directly from the index', async ({ page }) => {
      const canvas = page.locator('[data-ready] canvas')
      await expect(canvas).toBeVisible()
      const { width, height } = (await canvas.boundingBox())!
      await canvas.tap({ position: { x: width * 0.63, y: height * 0.41 } })
      await expect(page.getByRole('dialog', { name: 'Projects' })).toBeVisible()
    })

    for (const vertical of [false, true]) {
      test(vertical ? 'scroll vertically over the rack' : 'swipe to rotate without navigating', async ({ page }) => {
        if (vertical) await page.setViewportSize({ width: 390, height: 440 })
        const canvas = page.locator('[data-ready] canvas')
        await expect(canvas).toBeVisible()
        await expect(page.getByText('swipe to rotate')).toBeVisible()
        await canvas.scrollIntoViewIfNeeded()
        await expect(canvas).toHaveCSS('touch-action', 'pan-y')
        const { x, y, width } = (await canvas.boundingBox())!
        const client = await page.context().newCDPSession(page)
        const start = await page.evaluate(() => scrollY)
        const point = (offset: number) => ({
          x: x + width * 0.75 - (vertical ? 0 : offset),
          y: y + 160 - (vertical ? offset : 0),
        })
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] })
        for (const offset of [30, 60, 90, 120]) {
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(offset)] })
        }
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        if (vertical) await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start)
        else await expect(page.getByText('[reset view]')).toBeVisible()
        await expect(page).toHaveURL('/')
      })
    }
  })
})
