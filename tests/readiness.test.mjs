import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium, devices } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import { controlClock } from './journeys.mjs'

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
  await page.locator('.copy .install').click()
  assert.ok(await page.locator('#install[open]').isVisible())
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
  assert.equal(await meta('og:image'), canonical + 'hermretro.png')
  const png = readFileSync('dist/hermretro.png')
  assert.equal(png.readUInt32BE(16), Number(await meta('og:image:width')))
  assert.equal(png.readUInt32BE(20), Number(await meta('og:image:height')))
  assert.equal(await page.locator('meta[name=robots][content*=noindex]').count(), 0)
  await page.goto(origin + '/not/a/page')
  assert.match(await meta('robots'), /noindex/)
  assert.equal(await page.locator('#home').getAttribute('href'), '/')
})

for (const model of ['iPhone 13', 'Pixel 5']) {
  test(
    model + ' emulation defers passive video and recovers a failed download at the requested chapter',
    async (t) => {
      const page = await open(t, {
        ...devices[model],
        reducedMotion: model === 'iPhone 13' ? 'reduce' : 'no-preference',
      })
      if (model === 'Pixel 5')
        await page.addInitScript(() =>
          Object.defineProperty(navigator, 'connection', { value: { saveData: true } }),
        )
      let requests = 0
      const interrupted = Promise.withResolvers()
      t.after(() => interrupted.resolve())
      await page.route('**/*.mp4', async (route) => {
        if (++requests === 1) {
          await interrupted.promise
          await route.abort('internetdisconnected')
        } else await route.continue()
      })
      await page.goto(origin)
      await page
        .locator('#tour')
        .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await page.waitForSelector('video[poster]')
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      assert.equal(requests, 0)
      await page.locator('[data-time="23"]').tap()
      await page.waitForSelector('video[aria-busy=true]')
      interrupted.resolve()
      await page.getByRole('button', { name: 'Retry walkthrough' }).tap()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return v.readyState >= 2 && !v.seeking && v.currentTime >= 23 && !v.paused
      })
      assert.equal(requests, 2)
      assert.equal(await page.locator('video[aria-busy=true]').count(), 0)
      assert.equal(await page.locator('video').evaluate((v) => v.videoWidth), 512)
    },
  )
}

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

test('An intermediate fullscreen size keeps the selected chapter and avoids reloading the phone cut', async (t) => {
  const page = await open(t, { ...devices['iPhone 13'], reducedMotion: 'reduce' })
  const clips = []
  page.on('request', (r) => {
    if (r.url().endsWith('.mp4')) clips.push(r.url())
  })
  await page.clock.install()
  await page.goto(origin)
  await page.locator('.copy .watch').tap()
  await page.locator('[data-time="23"]').tap()
  const atChapter = (width) =>
    page.waitForFunction((w) => {
      const video = document.querySelector('video')
      return (
        video.videoWidth === w && video.readyState >= 2 && !video.seeking && video.currentTime === 23
      )
    }, width)
  await atChapter(512)
  // Reproduce Firefox dropping writes between metadata and the first frame.
  await page.locator('video').evaluate((video) => {
    const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime')
    let decoded = true
    video.addEventListener('emptied', () => {
      decoded = false
    })
    video.addEventListener(
      'loadeddata',
      () => {
        decoded = true
      },
      { capture: true },
    )
    Object.defineProperty(video, 'currentTime', {
      get: time.get,
      set(value) {
        if (decoded) time.set.call(this, value)
      },
    })
  })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 1000))
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => dispatchEvent(new Event('resize')))
    await page.clock.runFor(40)
    assert.equal(await page.locator('video').evaluate((v) => v.currentTime), 23)
  }
  await page.clock.resume()
  await atChapter(1432)
  assert.equal(clips.length, 2)
  assert.match(clips[0], /tour-phone-/)
  assert.doesNotMatch(clips[1], /tour-phone-/)
})
