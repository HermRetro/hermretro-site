import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import { controlClock } from './journeys.mjs'
import { COMING_SOON } from '../vite.config.js'

let browser, server, origin
before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
})
after(async () => {
  await browser?.close()
  await server?.close()
})

async function open(t, options = {}) {
  const page = await browser.newPage(options)
  t.after(() => page.close())
  page.setDefaultTimeout(8000)
  return page
}

test('The homepage starts when Safari cannot read back a sprite canvas', async (t) => {
  const page = await open(t)
  await page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.getImageData = () => {
      throw new DOMException('Canvas readback unavailable', 'InvalidStateError')
    }
  })
  await page.goto(origin)
  await page.locator('main.ready h1').waitFor()
  if (COMING_SOON) {
    assert.ok(await page.locator('.copy .coming-soon').isVisible())
  } else {
    await page.locator('.copy .install').click()
    assert.ok(await page.locator('#install[open]').isVisible())
    await page.keyboard.press('Escape')
  }
  await page.locator('.game button').first().click()
  await page.waitForSelector('main[data-world="apex-sprint-gp"]')
})

test('Search and share cards are complete before any scripts run', async (t) => {
  const page = await open(t, { javaScriptEnabled: false })
  await page.goto(origin)
  const canonical = 'https://hermretro.com/'
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), canonical)
  const website = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())
  assert.deepEqual(website, {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'HermRetro',
    url: canonical,
  })
  const meta = (tag) =>
    page.locator('meta[name="' + tag + '"], meta[property="' + tag + '"]').getAttribute('content')
  assert.match(await meta('description'), /Game Boy/)
  assert.equal(await meta('og:url'), canonical)
  assert.equal(await meta('og:type'), 'website')
  assert.equal(await meta('og:site_name'), website.name)
  assert.equal(await meta('og:image:type'), 'image/png')
  assert.equal(await meta('twitter:card'), 'summary_large_image')
  for (const key of ['title', 'description', 'image', 'image:alt']) {
    const value = await meta('og:' + key)
    assert.ok(value.trim())
    assert.equal(await meta('twitter:' + key), value)
  }
  const image = COMING_SOON ? 'hermretro-coming-soon.png' : 'hermretro.png'
  assert.equal(await meta('og:image'), canonical + image)
  assert.equal((await meta('og:image:alt')).includes('Coming Soon'), COMING_SOON)
  const png = readFileSync('dist/' + image)
  assert.equal(png.readUInt32BE(16), Number(await meta('og:image:width')))
  assert.equal(png.readUInt32BE(20), Number(await meta('og:image:height')))
  assert.equal(await page.locator('meta[name=robots][content*=noindex]').count(), 0)
  await page.goto(origin + '/not/a/page')
  assert.match(await meta('robots'), /noindex/)
  assert.equal(await page.locator('#home').getAttribute('href'), '/')
})

test('Idle animations keep changing without growing the canvas pool', async (t) => {
  const page = await open(t)
  await controlClock(page)
  await page.goto(origin)
  const result = await page.evaluate(() => {
    const scenes = 5
    for (let i = 0; i <= scenes; i++) window.advance()
    const create = document.createElement.bind(document)
    let allocations = 0
    document.createElement = (tag, ...args) => {
      if (tag === 'canvas') allocations++
      return create(tag, ...args)
    }
    const poses = new Set()
    for (let i = 0; i < 240; i++) {
      window.advance()
      if (i % 3 === 0) poses.add(document.querySelector('#avatar').toDataURL())
    }
    return { allocations, poses: poses.size }
  })
  assert.equal(result.allocations, 0)
  assert.ok(result.poses >= 6)
})
