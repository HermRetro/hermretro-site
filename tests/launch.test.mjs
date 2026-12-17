import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { test, before, after } from 'node:test'
import { chromium, request } from 'playwright-core'
import { preview } from 'vite'
import { releaseHeaders } from '../tools/headers.mjs'
import { controlClock, checkArrival, checkTouchPlay, checkCampfires } from './journeys.mjs'
import { canonical, checkRedirects } from '../tools/redirects.mjs'

const live = process.argv[2] === '--live'
let browser, server, origin, client
before(async () => {
  if (live) {
    await checkRedirects()
    origin = canonical
  } else {
    server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
    origin = 'http://127.0.0.1:' + server.httpServer.address().port
  }
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
  client = await request.newContext()
})
after(async () => {
  await client?.dispose()
  await browser?.close()
  await server?.close()
})

async function open(t, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 900,
    isMobile: width < 900,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    if (
      message.location().url === origin + '/missing/deep/trail' &&
      message.text().includes('status of 404')
    )
      return
    errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url() !== origin + '/missing/deep/trail')
      errors.push(response.url())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  return page
}

test('Pages headers protect nested errors, deliver video and cache only fingerprinted assets', async () => {
  const { assets, text } = releaseHeaders('dist')
  assert.equal(readFileSync('dist/_headers', 'utf8'), text)
  assert.ok(assets.length > 0)
  const discover = existsSync('dist/discover/index.html')
  if (live) assert.ok(discover, 'Build the public website with --mode discover')
  for (const path of [
    '/',
    ...(discover ? ['/discover/'] : []),
    '/missing/deep/trail',
    '/assets/gone',
    '/roms/apex-sprint-gp.gbc',
    '/roms/starling-patrol.gbc',
    '/roms/clover-cup.gbc',
    '/player/binjgb.wasm',
    '/hermretro.png',
    '/robots.txt',
    '/sitemap.xml',
    '/favicon.png',
    '/apple-touch-icon.png',
    ...assets,
  ]) {
    const video = path.endsWith('.mp4')
    const missing = path === '/missing/deep/trail' || path === '/assets/gone'
    const response = await client.get(origin + path, {
      maxRedirects: 0,
      headers: video ? { Range: 'bytes=0-31' } : { Accept: 'text/html' },
    })
    const headers = new Headers(response.headers())
    if (live && !missing) assert.doesNotMatch(headers.get('x-robots-tag') ?? '', /noindex|none/i)
    // A cold Pages edge can send the full MP4. A warm edge can honor Range.
    const partial = video && (!live || response.status() === 206)
    assert.equal(response.status(), missing ? 404 : partial ? 206 : 200, path)
    assert.equal(
      headers.get('cache-control'),
      missing && live
        ? 'no-store'
        : assets.includes(path)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      path,
    )
    assert.equal(headers.get('x-content-type-options'), 'nosniff')
    const csp = headers.get('content-security-policy')
    assert.match(csp, /frame-ancestors 'none'/)
    if (path === '/discover/')
      assert.ok(csp.includes("connect-src 'self' https://discover.hermretro.com"))
    assert.doesNotMatch(csp, /'unsafe-(inline|eval)'/)
    if (video) assert.match(headers.get('content-type'), /^video\/mp4/)
    if (path.endsWith('.wasm')) assert.match(headers.get('content-type'), /application\/wasm/)
    const body = await response.body()
    if (missing) assert.ok(body.equals(readFileSync('dist/404.html')), path)
    if (live && !video && !missing) {
      const file = path.endsWith('/') ? path + 'index.html' : path
      assert.ok(body.equals(readFileSync('dist' + file)), 'Deployment differs from build at ' + path)
    }
    if (video) {
      const bytes = readFileSync('dist' + path)
      if (partial) {
        assert.equal(headers.get('content-range'), 'bytes 0-31/' + bytes.length, path)
        assert.ok(body.equals(bytes.subarray(0, 32)), path)
      }
      if (!partial || live) {
        const full = partial ? await client.get(origin + path, { maxRedirects: 0 }) : response
        assert.equal(full.status(), 200, path)
        assert.ok((await full.body()).equals(bytes), path)
      }
    }
  }
})

test('Both walkthroughs, game and site fit the release size budgets', () => {
  const paths = readdirSync('dist', { recursive: true })
  const bytes = paths
    .map((path) => statSync('dist/' + path))
    .filter((s) => s.isFile())
    .reduce((sum, s) => sum + s.size, 0)
  assert.ok(bytes < 6 * 1024 * 1024, 'Website size ' + bytes)
  const videos = paths.filter((path) => path.endsWith('.mp4'))
  assert.equal(videos.length, 2)
  for (const path of videos)
    assert.ok(statSync('dist/' + path).size < (path.includes('phone') ? 1.65 : 2.6) * 1024 * 1024, path)
})

async function audit(page, state) {
  const violations = await page.evaluate(async () => {
    const results = await axe.run({
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
    })
    return results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
  })
  assert.deepEqual(violations, [], state + ': ' + JSON.stringify(violations))
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [320, 568],
  [568, 320],
  [2560, 1080],
  [3840, 2160],
]) {
  test('Accessibility and navigation at ' + width + '×' + height, async (t) => {
    const page = await open(t, width, height)
    await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' })
    await page.goto(origin)
    assert.equal(page.url(), origin + '/')
    assert.match(await page.title(), /HermRetro/)
    await page.waitForSelector('main.ready h1')
    assert.equal(await page.locator('vite-error-overlay').count(), 0)
    await page.evaluate(() => document.fonts.ready)
    await audit(page, 'home')
    if (width === 1440 || width === 390) {
      await page.locator('.copy .install').press('Enter')
      await page.waitForSelector('#install[open]')
      await audit(page, 'install')
      await page.locator('#show-guide').press('Enter')
      await audit(page, 'installation guide')
      await page.locator('#guide-back').click()
      await page.keyboard.press('Escape')
      await page.locator('.slot .launch').click()
      await page.waitForSelector('#player[data-state=playing]')
      await audit(page, 'player')
    }
    const response = await page.goto(origin + '/missing/deep/trail')
    assert.equal(response.status(), 404)
    await page.waitForSelector('#scene[data-region="Sunset Lake"]')
    await audit(page, '404')
    await page.keyboard.down('d')
    await page.waitForSelector('#scene.playing')
    await page.keyboard.up('d')
  })
}

for (const [width, height, videoWidth] of [
  [1280, 800, 1432],
  [390, 844, 512],
]) {
  test(
    'Cold start and playable video handoff at 1.6 Mbps on ' + width + '×' + height,
    { timeout: 60000 },
    async (t) => {
      const page = await open(t, width, height)
      const network = await page.context().newCDPSession(page)
      await network.send('Network.enable')
      await network.send('Network.setCacheDisabled', { cacheDisabled: true })
      await network.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 200000,
        uploadThroughput: 94000,
      })
      const requests = []
      page.on('request', (r) => requests.push(r.url()))
      await page.goto(origin)
      await page.waitForSelector('main.ready h1')
      const metrics = await page.evaluate(() => {
        const entries = performance
          .getEntriesByType('navigation')
          .concat(performance.getEntriesByType('resource'))
        return {
          bytes: entries.reduce((sum, e) => sum + e.encodedBodySize, 0),
          loadMs: Math.round(entries[0].loadEventEnd),
        }
      })
      t.diagnostic(JSON.stringify(metrics))
      assert.ok(metrics.bytes > 0 && metrics.bytes < 450 * 1024)
      assert.ok(!requests.some((url) => /\.mp4|\/player\/|\/roms\/|world-404/.test(url)))
      await page.locator('.copy .watch').click()
      await page.locator('#tour-toggle').click()
      await page.waitForFunction(() => document.querySelector('video').currentTime > 0.15)
      const downloads = requests.filter((url) => url.endsWith('.mp4'))
      assert.equal(downloads.length, 1)
      assert.equal(downloads[0].includes('tour-phone-'), videoWidth === 512)
      assert.ok(await page.locator('video').evaluate((v) => v.src.startsWith('data:video/mp4;')))
      assert.equal(await page.locator('video').evaluate((v) => v.videoWidth), videoWidth)
      await page.locator('#tour-toggle').click()
      await page.locator('.chapters button').last().click()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return v.paused && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - 40) < 0.1
      })
      await page.locator('#take-over').click()
      await page.waitForSelector('#player[data-state=playing]')
      const frame = await page.locator('#player canvas').evaluate((c) => c.toDataURL())
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction(
        (before) => document.querySelector('#player canvas').toDataURL() !== before,
        frame,
      )
    },
  )
}

test('Nous Girl catches up and dances on the served site', async (t) => {
  const page = await open(t, 1280, 800)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await controlClock(page)
  await page.goto(origin)
  await checkArrival(page)
})

test('Phone controls, rotation and sound work on the served cartridge', async (t) => {
  const page = await open(t, 390, 844)
  await page.goto(origin)
  await checkTouchPlay(page)
})

test('The nested missing page restores only discoveries saved at a campfire', async (t) => {
  const page = await open(t, 390, 844)
  await controlClock(page)
  await checkCampfires(page, origin, '/missing/deep/trail')
})
