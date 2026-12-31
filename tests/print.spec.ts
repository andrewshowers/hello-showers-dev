import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { readRows } from '../src/home/readRows.js'

test('the shader grid reads bottom up and keeps interior whitespace', () => {
  const pixels = new Uint8Array([
    0,0,0,0, 255,0,0,0, 0,0,0,0, 0,6,0,0,
    0,0,0,0, 0,1,0,0, 0,0,0,0, 0,0,0,0,
  ])
  expect(readRows(pixels, 4, ' #', '|', ' ─', false)).toEqual(['|', '# ─'])
  expect(readRows(pixels, 4, ' #', '|', ' ─', true)).toEqual(['|', '  ─'])
})

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, reducedMotion: 'reduce' })

for (const phone of [false, true]) {
  test('print a rack on ' + (phone ? 'mobile' : 'desktop'), async ({ page }) => {
    if (phone) await page.setViewportSize({ width: 360, height: 740 })
    await page.addInitScript(() => localStorage.setItem('rack-print-unlocked', 'yes'))
    await page.goto('/')
    const button = (name: string) => page.getByRole('button', { name })
    if (phone) {
      await button('How the rack works').click()
      await button('Edges').click()
    }
    await expect(page.locator('[data-ready] canvas')).toBeVisible()
    await button('Print rack').click()
    await expect(page.getByText(phone ? /HELLO-01 .* Edges/ : /HELLO-01 .* ASCII/)).toBeVisible()
    await button('Blueprint').click()
    await expect(page.getByText('Blueprint / 1200 × 1500 px')).toBeVisible()
    await page.getByLabel('Caption').fill('Test print')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const canvas = dialog.locator('canvas')
    expect(await canvas.evaluate(el => {
      const ctx = (el as HTMLCanvasElement).getContext('2d')!
      return ctx.measureText('i').width === ctx.measureText('M').width
    })).toBe(true)
    const download = async (type: string) => {
      const next = page.waitForEvent('download')
      await button('Save ' + type).click()
      return readFile(await (await next).path())
    }
    const png = await download('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 1500])
    await button('Thermal').click()
    await expect(page.getByText('Thermal / 1200 × 1500 px')).toBeVisible()
    const thermal = await download('PNG')
    expect(thermal.equals(png)).toBe(false)
    // Sample the barcode in the exported image, including both quiet zones.
    const widths = await page.evaluate(async data => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, -1370)
      const row = ctx.getImageData(410, 0, 716, 1).data
      const runs = [0]
      for (let x = 0; x < row.length; x += 4) {
        if (x && row[x] !== row[x - 4]) runs.push(0)
        runs[runs.length - 1]++
      }
      return runs
    }, thermal.toString('base64'))
    expect(widths[0]).toBe(40)
    expect(widths.at(-1)).toBe(40)
    expect(widths.slice(1, -1)).toHaveLength(99)
    expect(new Set(widths.slice(1, -1))).toEqual(new Set([4, 12]))
    const text = (await download('TXT')).toString()
    expect(text.split('\n').length).toBeGreaterThan(15)
    expect(text).toMatch(/[│|]/)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(button('Print rack')).toBeFocused()
  })
}

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort())
})

test('the rear PSU ignores drags and prints the current angle from the keyboard', async ({ page }) => {
  // Leave the developer's clipboard alone.
  await page.addInitScript(() => {
    let copy = ''
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value: string) => { copy = value },
      readText: async () => copy,
    } })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name })
  const right = button('Rotate right')
  await expect(right).toBeVisible()
  await right.press('Enter')
  await expect(page.getByText('[reset view]')).toBeVisible()
  await right.press('Enter')
  const psu = button('HELLO-01 rear power supply')
  await expect(psu).toBeVisible()
  const { x, y } = (await psu.boundingBox())!
  await page.mouse.move(x + 10, y + 15)
  await page.mouse.down()
  await page.mouse.move(x + 40, y + 15)
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(button('Print rack')).toHaveCount(0)
  await psu.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('Print shop unlocked')
  await psu.press('Enter')
  await expect(page.getByText('HELLO-01 / 180° / ASCII')).toBeVisible()
  await button('Copy art').click()
  await expect(page.getByRole('status')).toHaveText('Rack copied.')
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text.split('\n').length).toBeGreaterThan(15)
  await button('Receipt').click()
  await page.getByLabel('Caption').fill('My copy')
  const save = page.waitForEvent('download')
  await button('Save TXT').click()
  expect(await readFile(await (await save).path(), 'utf8')).toBe(text)
  await button('Close').click()
  await expect(psu).toBeFocused()
  await button('reset view').click()
  await expect(psu).toHaveCount(0)
  await button('Print rack').click()
  await expect(page.getByText('HELLO-01 / 343° / ASCII')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload()
  await button('Rotate right').click()
  await button('Print rack').click()
  await expect(page.getByText(/HELLO-01 \/ (90|270)° \/ ASCII/)).toBeVisible()
})

test.describe('small touchscreen', () => {
  test.use({ viewport: { width: 320, height: 600 }, hasTouch: true })

  test('tap the rear PSU, close the shop and open a section', async ({ page }) => {
    await page.goto('/')
    const button = (name: string) => page.getByRole('button', { name })
    await button('Rotate left').tap()
    await expect(page.getByText('[reset view]')).toBeVisible()
    await button('Rotate left').tap()
    await button('HELLO-01 rear power supply').tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await button('Print rack').tap()
    await expect(page.getByRole('dialog', { name: 'Rack print shop' })).toBeVisible()
    await button('Close').tap()
    await page.locator('.rack-index').getByRole('link', { name: 'Guestbook' }).tap()
    await expect(page).toHaveURL('/guestbook')
  })
})

test('the rear PSU slides out and returns while the rack holds its angle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name })
  await page.locator('[data-ready] canvas').waitFor()
  await button('How the rack works').click()
  await expect(button('Print rack')).toHaveCount(0)
  await page.getByText('Experiment', { exact: true }).click()
  await button('Ultra').click()
  await button('Rotate right').dblclick()
  const psu = button('HELLO-01 rear power supply')
  await psu.waitFor()
  // Finish the turn, then cross both the 12s idle timeout and return tween.
  await page.clock.fastForward(1000)
  await psu.focus()
  const idle = async () => {
    await page.clock.fastForward(15000)
    await page.clock.fastForward(3000)
    await expect(psu).toBeFocused()
  }
  await idle()
  await expect(button('Print rack')).toHaveCount(0)
  const seated = (await psu.boundingBox())!
  await psu.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('Print shop unlocked')
  await page.clock.fastForward(50)
  await page.clock.fastForward(650)
  expect((await psu.boundingBox())!.width).toBeGreaterThan(seated.width)
  await page.clock.fastForward(1500)
  await page.clock.fastForward(500)
  expect((await psu.boundingBox())!.width).toBeCloseTo(seated.width, 1)
  await psu.press('Enter')
  await expect(page.getByText('HELLO-01 / 180° / ASCII')).toBeVisible()
  await page.clock.fastForward(15000)
  await page.keyboard.press('Escape')
  await idle()
})
