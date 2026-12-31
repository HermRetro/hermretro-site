import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, before, after } from 'node:test'
import { chromium, request } from 'playwright-core'
import { preview } from 'vite'
import { releaseHeaders } from '../tools/headers.mjs'
import { controlClock, checkArrival, checkTouchPlay, checkCampfires } from './journeys.mjs'
import { canonical, checkRedirects } from '../tools/redirects.mjs'
import { COMING_SOON, ENABLE_404_GAME } from '../vite.config.js'
import { variant } from './variant.mjs'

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

async function open(t, width, height, base = origin) {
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
      message.location().url === base + '/missing/deep/trail' &&
      message.text().includes('status of 404')
    )
      return
    errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url() !== base + '/missing/deep/trail')
      errors.push(response.url())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  return page
}

test('Pages headers protect nested errors and cache only fingerprinted assets', async () => {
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
    '/hermretro-coming-soon.png',
    '/robots.txt',
    '/sitemap.xml',
    '/favicon.png',
    '/apple-touch-icon.png',
    ...assets,
  ]) {
    const missing = path === '/missing/deep/trail' || path === '/assets/gone'
    const response = await client.get(origin + path, {
      maxRedirects: 0,
      headers: { Accept: 'text/html' },
    })
    const headers = new Headers(response.headers())
    if (live && !missing) assert.doesNotMatch(headers.get('x-robots-tag') ?? '', /noindex|none/i)
    assert.equal(response.status(), missing ? 404 : 200, path)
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
    if (path.endsWith('.wasm')) assert.match(headers.get('content-type'), /application\/wasm/)
    const body = await response.body()
    if (missing) assert.ok(body.equals(readFileSync('dist/404.html')), path)
    if (live && !missing) {
      const file = path.endsWith('/') ? path + 'index.html' : path
      assert.ok(body.equals(readFileSync('dist' + file)), 'Deployment differs from build at ' + path)
    }
  }
})

test('With more files than header rules, only the smallest go without a long cache lifetime', (t) => {
  const dist = mkdtempSync(join(tmpdir(), 'hermretro-headers-'))
  t.after(() => rmSync(dist, { recursive: true }))
  mkdirSync(join(dist, 'assets/world-404'), { recursive: true })
  writeFileSync(join(dist, '404.html'), '')
  const name = (i) => 'assets/world-404/chunk-' + String(i).padStart(8, '0') + '.js'
  for (let i = 1; i <= 120; i++) writeFileSync(join(dist, name(i)), 'x'.repeat(i))
  const { assets, text } = releaseHeaders(dist)
  assert.equal(text.match(/^\//gm).length, 100)
  assert.deepEqual(
    assets,
    Array.from({ length: 99 }, (_, i) => '/' + name(i + 22)),
  )
})

test('The site and World 4-04 each fit their release size budget', () => {
  const sizes = { site: 0, game: 0 }
  for (const path of readdirSync('dist', { recursive: true })) {
    const file = statSync('dist/' + path)
    const game = (ENABLE_404_GAME && path === '404.html') || path.startsWith('assets/world-404/')
    if (file.isFile()) sizes[game ? 'game' : 'site'] += file.size
  }
  assert.ok(sizes.site < 2 * 1024 * 1024, 'Website size ' + sizes.site)
  assert.equal(sizes.game > 0, ENABLE_404_GAME)
  assert.ok(sizes.game < 12 * 1024 * 1024, 'World 4-04 size ' + sizes.game)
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
      if (COMING_SOON) {
        assert.ok(await page.locator('.copy .coming-soon').isVisible())
        assert.equal(await page.locator('.install, #install, .needs, .nav a').count(), 0)
      } else {
        await page.locator('.copy .install').press('Enter')
        await page.waitForSelector('#install[open]')
        await audit(page, 'install')
        await page.locator('#show-guide').press('Enter')
        await audit(page, 'installation guide')
        await page.locator('#guide-back').click()
        await page.keyboard.press('Escape')
      }
      for (const game of await page.locator('.game').all()) {
        await game.locator('button').click()
        const slug = await game.getAttribute('data-rom')
        await page.waitForSelector('main[data-world="' + slug + '"]')
        await audit(page, slug)
      }
      await page.locator('.shelf .launch').click()
      await page.waitForSelector('#player[data-state=playing]')
      await audit(page, 'player')
    }
    const response = await page.goto(origin + '/missing/deep/trail')
    assert.equal(response.status(), 404)
    await page.waitForSelector(
      ENABLE_404_GAME ? '#scene[data-region="Sunset Lake"]' : '#fallback canvas',
    )
    await audit(page, '404')
    if (ENABLE_404_GAME) {
      await page.keyboard.down('d')
      await page.waitForSelector('#scene.playing')
      await page.keyboard.up('d')
    } else {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const home = page.getByRole('link', { name: 'Back to HermRetro' })
      if (width < 900) await home.tap()
      else await home.press('Enter')
      await page.waitForURL(origin + '/')
    }
  })
}

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test(
    'Cold start, first pick and play at 1.6 Mbps on ' + width + '×' + height,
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
      const loaded = () =>
        page.evaluate(() => {
          const entries = performance
            .getEntriesByType('navigation')
            .concat(performance.getEntriesByType('resource'))
          return {
            bytes: entries.reduce((sum, e) => sum + e.encodedBodySize, 0),
            loadMs: Math.round(entries[0].loadEventEnd),
          }
        })
      const metrics = await loaded()
      assert.ok(metrics.bytes > 0 && metrics.bytes < 200 * 1024)
      assert.ok(!requests.some((url) => /\/player\/|\/roms\/|world-404/.test(url)))
      const start = Date.now()
      await page.locator('.game button').last().click()
      await page.waitForSelector('[data-world=clover-cup]', { timeout: 15000 })
      const pickMs = Date.now() - start
      t.diagnostic(JSON.stringify({ ...metrics, pickMs, picked: (await loaded()).bytes }))
      await page.locator('.shelf .launch').click()
      await page.waitForSelector('#player[data-state=playing]')
      const frame = await page.locator('#player canvas').evaluate((c) => c.toDataURL())
      await page.keyboard.press('Enter')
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

// Locally the nested game journey can use a second build. Live checks only visit the released site.
if (!live || ENABLE_404_GAME) {
  test('The nested missing page restores only discoveries saved at a campfire', async (t) => {
    let base = origin
    if (!ENABLE_404_GAME) {
      const outDir = await variant({ game: true })
      const game = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
      t.after(() => game.close())
      base = 'http://127.0.0.1:' + game.httpServer.address().port
    }
    const page = await open(t, 390, 844, base)
    await controlClock(page)
    await checkCampfires(page, base, '/missing/deep/trail')
  })
}
