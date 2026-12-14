import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { fileURLToPath } from 'node:url'

let browser
before(async () => {
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
})

async function openSite(t, width, height, dpr = 1, controlTime = false) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  // Serve the production bundle directly from disk, with all external requests blocked.
  await page.route('**/*', async (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== 'https://site.test') return route.abort()
    const file = pathname === '/' ? '/index.html' : pathname
    try {
      const asset = fileURLToPath(new URL('../dist' + file, import.meta.url))
      await route.fulfill({ path: asset })
    } catch {
      errors.push(file)
      await route.abort()
    }
  })
  page.setDefaultTimeout(3500)
  if (controlTime)
    await page.addInitScript(() => {
      let frame,
        now = 0
      window.requestAnimationFrame = (callback) => {
        frame = callback
        return 1
      }
      window.advance = () => frame((now += 50))
    })
  await page.goto('https://site.test/')
  await page.evaluate(() => document.fonts.ready)
  assert.deepEqual(errors, [])
  return page
}
for (const [width, height, dpr] of [
  [1440, 900, 1],
  [390, 844, 3],
  [320, 568, 2],
  [844, 390, 2],
  [2560, 1080, 1],
  [768, 1024, 2],
]) {
  test('Layout ' + width + '×' + height, async (t) => {
    const page = await openSite(t, width, height, dpr)
    const bounds = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      ready: [...document.images].every((img) => img.complete && img.naturalWidth > 0),
      hero: document.querySelector('h1').getBoundingClientRect().toJSON(),
      avatar: document.querySelector('#avatar').getBoundingClientRect().toJSON(),
      size: document.querySelector('#avatar').width,
    }))
    assert.equal(bounds.width, width)
    assert.equal(bounds.ready, true)
    assert.equal(bounds.size % 104, 0)
    assert.ok(bounds.hero.x >= 0 && bounds.hero.right <= width && bounds.hero.bottom <= height)
    assert.ok(
      bounds.avatar.bottom - (10 * bounds.size) / 104 / dpr <= height,
      JSON.stringify(bounds.avatar),
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('.copy .install').click()
    assert.ok(await page.locator('#install').isVisible())
    await page.keyboard.press('Escape')
    await page.locator('.copy .watch').click()
    await page.waitForFunction(() => scrollY > 0)
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForFunction(() => {
      const avatar = document.querySelector('#avatar').getBoundingClientRect()
      return avatar.top > 0 && avatar.bottom < innerHeight
    })
    await page.locator('.top').click()
    await page.waitForFunction(() => scrollY === 0)
  })
}
test('Studio, cartridge selection and playable demos', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.locator('.styles button').last().click()
  assert.equal(
    await page
      .locator('.styles .select')
      .textContent()
      .then((s) => s.trim()),
    'Night',
  )
  await page.locator('.steps button').last().click()
  await page.locator('#try').click()
  await page.locator('#action').click()
  await page.locator('#player .close').click()
  for (let i = 0; i < 3; i++) {
    await page.locator('.game').nth(i).click()
    const title = await page.locator('.game.active strong').textContent()
    await page.locator('.shelf .launch').click()
    assert.equal((await page.locator('#game-title').textContent()).trim(), title)
    await page.keyboard.press('Escape')
  }
  await page.locator('.skin').last().click()
  assert.match(await page.locator('.device img').first().getAttribute('src'), /clear-blue/)
})
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test('Scroll, catch up and dance once at ' + width, async (t) => {
    const page = await openSite(t, width, height, 1, true)
    const result = await page.evaluate(() => {
      const avatar = document.querySelector('#avatar')
      const frame = () => avatar.toDataURL()
      const position = () => avatar.getBoundingClientRect()
      window.advance()
      scrollTo(0, document.documentElement.scrollHeight)
      window.advance()
      const offscreen = position().bottom < 0
      // Advance the animation clock in 50 ms steps. The last leg runs left, then she turns right.
      const arrival = []
      let left = false
      for (let i = 0; i < 800; i++) {
        window.advance()
        const rect = position()
        if (rect.y < innerHeight - 300 || rect.bottom > innerHeight) continue
        if (avatar.dataset.dir === '1') left = true
        if (left && avatar.dataset.dir === '0') {
          arrival.push(frame())
          if (arrival.length === 65) break
        }
      }
      const unique = (start, end) => new Set(arrival.slice(start, end)).size
      return { offscreen, frames: arrival.length, dance: unique(0, 40), idle: unique(45, 65) }
    })
    assert.equal(result.offscreen, true)
    assert.equal(result.frames, 65)
    assert.ok(result.dance >= 6, JSON.stringify(result))
    assert.ok(result.idle <= 4, JSON.stringify(result))
  })
}
