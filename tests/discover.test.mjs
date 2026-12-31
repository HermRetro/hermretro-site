import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox, webkit } from 'playwright-core'
import { preview } from 'vite'
import { ENABLE_404_GAME } from '../vite.config.js'
import { variant } from './variant.mjs'

const files = new Map()
function asset(path, source) {
  const bytes = readFileSync(source)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  files.set(sha256, bytes)
  return { path, sha256 }
}
const rom = asset('build/game.gbc', 'public/roms/apex-sprint-gp.gbc')
const screenshots = ['apex-sprint-gp', 'starling-patrol', 'clover-cup'].map((slug, i) =>
  asset('discover/0' + (i + 1) + '.png', 'assets/screens/' + slug + '.png'),
)
const titles = ['Apex Sprint GP', 'Clover Cup', 'Mesa', 'Photo Finish', 'Starling Patrol']
const games = Array.from({ length: 23 }, (_, i) => {
  const title = titles[i % 5]
  const slug = title.toLowerCase().replaceAll(' ', '-')
  return {
    id: String(i + 1),
    title: i < 5 ? title : 'Test ' + i,
    repository: i === 0 ? 'pixelbrook/apex-sprint-gp' : 'developer' + i + '/' + slug,
    commit: 'a'.repeat(40),
    version: '1.0.0',
    genre: i === 0 ? 'Racing' : 'Arcade',
    description: 'Race across the city in a sprint to the finish line.',
    changelog: 'First release',
    rom,
    screenshots,
    cover: asset('cover.png', 'assets/covers/' + slug + '.png'),
  }
})
const outDir = await variant({ mode: 'discover', comingSoon: true })
const released = await variant({ mode: 'discover', comingSoon: false })
let browser, server, origin, launchedServer, launchedOrigin
const loopback = { host: '127.0.0.1', port: 0 }
before(async () => {
  server = await preview({ build: { outDir }, preview: loopback })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  launchedServer = await preview({ build: { outDir: released }, preview: loopback })
  launchedOrigin = 'http://127.0.0.1:' + launchedServer.httpServer.address().port
  const name = process.env.BROWSER || 'chromium'
  browser = await { chrome: chromium, chromium, firefox, webkit }[name].launch({
    executablePath:
      process.env[name.toUpperCase() + '_PATH'] ||
      (name === 'chromium' ? process.env.CHROME_PATH : undefined),
  })
})
after(async () => {
  await browser?.close()
  await server?.close()
  await launchedServer?.close()
})

async function open(t, width = 1280, height = 800, site = origin) {
  const touch = width < 900
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch && browser.browserType() !== firefox,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(5000)
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  const api = {
    data: { format: 1, games },
    requests: [],
    queries: [],
    batches: [],
    badSlots: new Set(),
    reports: [],
    bad: new Set(),
    status: 200,
  }
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === site) return route.continue()
    if (url.origin !== 'https://discover.hermretro.com') {
      errors.push(url.href)
      return route.abort()
    }
    const headers = {
      'Access-Control-Allow-Origin': site,
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    api.requests.push(url.pathname)
    if (url.pathname === '/catalogue.json') {
      api.queries.push(url.search)
      const id = url.searchParams.get('game')
      let json = api.data
      if (api.paged && !id) {
        const n = Number(url.searchParams.get('page'))
        const offset = n ? (n - 1) * 20 : Number(url.searchParams.get('offset'))
        const total = json.games.length
        json = { ...json, total, games: json.games.slice(offset, offset + (n ? 20 : 2000)) }
        if (n) Object.assign(json, { page: n, genres: { Arcade: total } })
        if (!n && api.holdIndex) await api.holdIndex
      }
      if (id && !api.legacy) json = { ...json, games: json.games.filter((g) => g.id === id) }
      if (json.revision && url.searchParams.get('since') === json.revision)
        json = { format: 1, revision: json.revision, unchanged: true }
      return route.fulfill({ headers, json })
    }
    if (url.pathname === '/reports') {
      api.reports.push(request.postDataJSON())
      return route.fulfill({ headers, status: api.status, json: {} })
    }
    if (url.pathname === '/covers') {
      const keys = url.searchParams.get('files').split(',')
      api.batches.push({ game: url.searchParams.get('game'), keys })
      if (api.retryAfter) {
        headers['Access-Control-Expose-Headers'] = 'Retry-After'
        headers['Retry-After'] = api.retryAfter
        return route.fulfill({ headers, status: 429 })
      }
      const body = Buffer.concat(
        keys.flatMap((key) => {
          const digest = api.badSlots.has(key) ? games[1].cover.sha256 : key.split(':')[1]
          const data = files.get(digest)
          const size = Buffer.alloc(4)
          size.writeUInt32BE(data.length)
          return [size, data]
        }),
      )
      return route.fulfill({ headers, body })
    }
    const hash = url.pathname.split('/').at(-1)
    if (hash === rom.sha256 && api.hold) await api.hold
    const body = files.get(hash)
    if (!body) return route.abort()
    return route.fulfill({
      headers,
      body: api.bad.has(hash) ? Buffer.concat([body, Buffer.of(0)]) : body,
    })
  })
  return { page, api }
}
async function fits(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
}

test('Ordinary builds omit Discover from navigation, routes, assets, sitemap and policy', async (t) => {
  assert.equal(existsSync('dist/discover'), false)
  for (const path of readdirSync('dist', { recursive: true })) {
    if (/\.(html|js|css|xml)$|^_headers$/.test(path))
      assert.doesNotMatch(
        readFileSync(join('dist', path), 'utf8'),
        /\/discover\/|discover\.hermretro\.com|#discover\b/,
        path,
      )
  }
  const release = await preview({ preview: loopback })
  t.after(() => release.close())
  const site = 'http://127.0.0.1:' + release.httpServer.address().port
  const { page, api } = await open(t, 390, 844, site)
  await page.goto(site + '/?discover=1')
  await page.waitForSelector('main.ready .nav [data-link=games]')
  assert.equal(await page.getByRole('link', { name: 'Discover' }).count(), 0)
  for (const path of ['/discover', '/discover/', '/discover/?game=1', '/discover/index.html']) {
    const response = await page.goto(site + path)
    assert.equal(response.status(), 404, path)
    await page.waitForSelector(
      ENABLE_404_GAME ? '#scene[data-region="Sunset Lake"]' : '#fallback canvas',
    )
    assert.equal(await page.locator('#discover').count(), 0)
  }
  assert.deepEqual(api.requests, [])
})

test('The opt-in build keeps the catalogue out of the sitemap and permits direct access', () => {
  assert.doesNotMatch(
    readFileSync(join(outDir, 'sitemap.xml'), 'utf8'),
    /<loc>https:\/\/hermretro\.com\/discover\/<\/loc>/,
  )
  assert.match(
    readFileSync(join(outDir, '_headers'), 'utf8'),
    /connect-src 'self' https:\/\/discover\.hermretro\.com/,
  )
})

test('Coming Soon omits installation and repository links from the build', () => {
  for (const file of readdirSync(outDir, { recursive: true })) {
    if (!/\.(html|js)$/.test(file)) continue
    assert.doesNotMatch(
      readFileSync(join(outDir, file), 'utf8'),
      /github\.com|hermes:\/\/|Installation guide|Install from Git|Copy repository URL/i,
      file,
    )
  }
})

test('Link previews and narrow navigation work without JavaScript in both builds', async (t) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, javaScriptEnabled: false })
  t.after(() => page.close())
  for (const [url, name] of [
    [origin, 'hermretro-coming-soon'],
    [launchedOrigin, 'hermretro'],
  ]) {
    await page.goto(url)
    for (const tag of ['og:image', 'twitter:image']) {
      const meta = (key) =>
        page.locator('meta[property="' + key + '"], meta[name="' + key + '"]').getAttribute('content')
      assert.equal(await meta(tag), 'https://hermretro.com/' + name + '.png')
      assert.equal((await meta(tag + ':alt')).includes('Coming Soon'), url === origin)
    }
    assert.equal(await page.locator('.nav a').count(), url === origin ? 0 : 2)
    for (const element of await page.locator('.nav a, .copy .row > *').all()) {
      const box = await element.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= 320)
    }
  }
})

for (const [width, height] of [
  [1280, 800],
  [390, 844],
  [320, 568],
  [568, 320],
  [2560, 1080],
]) {
  test('Released homepage links to Discover and the game repository at ' + width, async (t) => {
    const { page } = await open(t, width, height, launchedOrigin)
    await page.goto(launchedOrigin)
    await page.waitForSelector('main.ready .nav')
    assert.equal(await page.locator('.coming-soon').count(), 0)
    assert.equal(await page.locator('.copy [data-link=studio]').count(), 0)
    assert.equal(await page.locator('.install').count(), 3)
    assert.equal(await page.locator('a[href="https://github.com/HermRetro/hermretro"]').count(), 2)
    await page.locator('.nav [data-link=games] + a[href="/discover/"]').click()
    await page.locator('#grid a').first().click()
    await page.waitForSelector('#github[href]')
    assert.equal(
      await page.locator('#github').getAttribute('href'),
      'https://github.com/' + games[0].repository + '/tree/' + games[0].commit,
    )
  })

  test('Unlisted Discover page, gallery and real cartridge at ' + width, async (t) => {
    const { page, api } = await open(t, width, height)
    await page.goto(origin)
    await page.waitForSelector('main.ready .nav')
    assert.deepEqual(api.requests, [])
    assert.deepEqual(await page.locator('span.coming-soon').allTextContents(), [
      'Coming Soon',
      'Coming Soon',
    ])
    assert.equal(await page.locator('.install, #install, .needs, a[href*="github.com"]').count(), 0)
    assert.equal(await page.locator('a[href^="/discover"]').count(), 0)
    assert.equal(await page.locator('meta[name=robots][content*=noindex]').count(), 0)
    assert.equal(await page.locator('.copy [data-link=studio]').count(), 0)
    await page.locator('.nav [data-link=games]').press('Enter')
    await page.waitForSelector('.shelf h2:focus')
    await page.locator('.bar.shown [data-link=studio]').press('Enter')
    await page.waitForSelector('.step h2:focus')
    await page.locator('.top').click()
    await page.waitForSelector('.bar.shown', { state: 'hidden' })
    await page.goto(origin + '/discover/')
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex')
    await page.waitForSelector('#grid img[src]')
    await fits(page)
    assert.equal(await page.locator('#grid a').count(), 20)
    assert.equal(await page.locator('#grid :is(.cart,canvas,video)').count(), 0)
    assert.ok(
      api.requests.every(
        (path) =>
          path === '/catalogue.json' ||
          games.some((game) => path === '/assets/' + game.id + '/' + game.cover.sha256),
      ),
    )
    if (width === 390) assert.ok(api.requests.length < 20)
    await page.locator('#grid a').first().click()
    await page.waitForSelector('#cover[src]')
    await fits(page)
    assert.equal(page.url(), origin + '/discover/?game=1')
    assert.equal(
      await page.locator('#license').getAttribute('href'),
      'https://discover.hermretro.com/licenses/1/' + games[0].commit,
    )
    assert.equal(await page.locator('#github, a[href*="github.com"]').count(), 0)
    await page.locator('#gallery button').first().click()
    await page.waitForSelector('#zoom[open] img')
    await page.keyboard.press('Escape')
    assert.ok(!api.requests.some((path) => path.endsWith(rom.sha256)))
    await page.locator('#play').click()
    await page.waitForSelector('#player[data-state=playing]')
    await page.waitForFunction(
      () =>
        new Set(document.querySelector('canvas').getContext('2d').getImageData(0, 0, 160, 144).data)
          .size > 5,
    )
    await page.keyboard.down('KeyZ')
    await page.waitForSelector('#action.pressed')
    await page.keyboard.up('KeyZ')
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [{ mapping: 'standard', buttons: [{}, { pressed: true }], axes: [1, 0] }],
      }),
    )
    await page.waitForSelector('[data-key=B].pressed')
    await page.waitForSelector('[data-key=right].pressed')
    await page.locator('#fullscreen').click()
    await page.waitForSelector('#player.expanded')
    if (await page.evaluate(() => document.fullscreenEnabled)) {
      await page.waitForFunction(() =>
        document.fullscreenElement?.contains(document.querySelector('canvas')),
      )
    }
    await page.locator('canvas').click({ trial: true })
    const bounds = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
    for (const selector of ['canvas', '#action', '.dpad', '[data-key=start]', '#fullscreen']) {
      const box = await page.locator(selector).boundingBox()
      assert.ok(
        box.x >= -1 &&
          box.y >= -1 &&
          box.x + box.width <= bounds.width + 1 &&
          box.y + box.height <= bounds.height + 1,
        selector + JSON.stringify(box),
      )
    }
    if (width < 900) await page.locator('#action').tap()
    await page.locator('#fullscreen').click()
    await page.locator('#player .close').click()
    const downloading = page.waitForEvent('download')
    await page.locator('#save').click()
    const download = await downloading
    assert.equal(download.suggestedFilename(), 'apex-sprint-gp.gbc')
    assert.deepEqual(readFileSync(await download.path()), files.get(rom.sha256))
    assert.equal(api.requests.filter((path) => path.endsWith(rom.sha256)).length, 1)
  })
}

test('Filter, sort, paginate and return to the same results', async (t) => {
  const { page } = await open(t)
  await page.goto(origin + '/discover/')
  await page.locator('#next').click()
  assert.equal(await page.locator('#grid a').count(), 3)
  await page.locator('#previous').click()
  await page.locator('#sort').selectOption('reverse')
  assert.equal(await page.locator('#grid strong').first().textContent(), 'Test 22')
  await page.locator('#genres input[value="Racing"]').check()
  assert.equal(await page.locator('#grid a').count(), 1)
  await page.locator('#search').fill('Clover')
  assert.equal(await page.locator('#count').textContent(), 'No games found')
  await page.locator('#genres input[value="Racing"]').uncheck()
  assert.equal(await page.locator('#grid strong').textContent(), 'Clover Cup')
  await page.locator('#search').fill('PixelBrook')
  await page.locator('#grid a').click()
  await page.waitForSelector('#title')
  await page.goBack()
  await page.waitForSelector('#grid a')
  assert.equal(await page.locator('#grid a').count(), 1)
})

function compactCards(length) {
  return Array.from({ length }, (_, i) => ({
    id: String(i + 1),
    title: 'Game ' + (i + 1),
    repository: 'studio/game-' + (i + 1),
    genre: 'Arcade',
    cover: games[i % 5].cover,
  }))
}

test('One request opens a 20,000 game shelf, then local search uses a single consistent index', async (t) => {
  const { page, api } = await open(t)
  api.paged = true
  api.data = { format: 1, revision: 'a'.repeat(64), games: compactCards(20000), batchCovers: true }
  await page.goto(origin + '/discover/')
  await page.locator('#grid strong').first().waitFor()
  assert.equal(await page.locator('#count').textContent(), '20000 games')
  assert.equal(await page.locator('#grid strong').count(), 20)
  assert.deepEqual(api.queries, ['?view=cards&offset=0&page=1'])
  await page.locator('#numbers [data-page="1000"]').click()
  await page.getByText('Game 20000', { exact: true }).waitFor()
  assert.equal(api.queries.length, 2)
  assert.equal(await page.locator('#grid strong').first().textContent(), 'Game 19981')
  const hold = Promise.withResolvers()
  api.holdIndex = hold.promise
  await page.locator('#search').fill('Game')
  await page.locator('#search').fill('Game 17239')
  hold.resolve()
  await page.getByText('Game 17239', { exact: true }).waitFor()
  assert.equal(await page.locator('#grid strong').count(), 1)
  assert.equal(api.queries.length, 12)
  assert.ok(api.queries.slice(3).every((q) => q.endsWith('&revision=' + api.data.revision)))
  await page.locator('#search').fill('Game 18011')
  assert.equal(await page.locator('#grid strong').textContent(), 'Game 18011')
  assert.equal(api.queries.length, 12)
})

test('Returning to the original shelf discards a late search index', async (t) => {
  const { page, api } = await open(t, 390)
  api.paged = true
  api.data = { format: 1, revision: 'c'.repeat(64), games: compactCards(342) }
  await page.goto(origin + '/discover/?page=18')
  await page.getByText('Game 342', { exact: true }).waitFor()
  assert.equal(await page.locator('#grid strong').count(), 2)
  const hold = Promise.withResolvers()
  api.holdIndex = hold.promise
  const requested = page.waitForRequest((r) => r.url().endsWith('?view=cards&offset=0&index=1'))
  await page.locator('#search').fill('Game 202')
  await requested
  await page.locator('#search').fill('')
  await page.getByText('Game 1', { exact: true }).waitFor()
  const late = page.waitForResponse((r) => r.url().endsWith('?view=cards&offset=0&index=1'))
  hold.resolve()
  await (await late).finished()
  await page.locator('#next').click()
  await page.getByText('Game 21', { exact: true }).waitFor()
  assert.ok(api.queries.at(-1).endsWith('&page=2'))
  await fits(page)
})

test('All 342 compact listings are reachable in order with at most 20 cards at a time', async (t) => {
  const { page, api } = await open(t)
  const cards = compactCards(342)
  api.data = { format: 1, revision: 'c'.repeat(64), total: cards.length, games: [...cards].reverse() }
  await page.goto(origin + '/discover/')
  await page.locator('#pages button[data-page="18"]').click()
  assert.deepEqual(await page.locator('#grid strong').allTextContents(), ['Game 341', 'Game 342'])
  await page.locator('#pages button[data-page="1"]').click()
  // Walk the pages in one task so the observer needn't fetch every off-screen cover.
  const pages = await page.evaluate(() => {
    const titles = []
    for (let i = 0; i < 18; i++) {
      if (i) document.querySelector('#next').click()
      titles.push([...document.querySelectorAll('#grid strong')].map((el) => el.textContent))
    }
    return titles
  })
  assert.deepEqual(
    pages.map((p) => p.length),
    [...Array(17).fill(20), 2],
  )
  assert.deepEqual(
    pages.flat(),
    cards.map((game) => game.title),
  )
  assert.deepEqual(api.queries, ['?view=cards&offset=0&page=1'])
  await page.locator('#search').fill('Game 108')
  assert.equal(await page.locator('#grid strong').textContent(), 'Game 108')
  assert.equal(new URL(page.url()).searchParams.has('page'), false)
})

test('Multiple genres, list layout and reading position survive a detail visit', async (t) => {
  const { page, api } = await open(t, 1280, 540)
  api.data.games = [...games, { ...games[1], id: '24', title: 'Ball', genre: 'Sports' }]
  await page.goto(origin + '/discover/')
  await page.locator('#genres input[value="Racing"]').check()
  await page.locator('#genres input[value="Arcade"]').check()
  await page.locator('[data-layout="list"]').click()
  await page.locator('#sort').selectOption('reverse')
  const url = new URL(page.url())
  assert.deepEqual(url.searchParams.getAll('genre').sort(), ['Arcade', 'Racing'])
  assert.equal(url.searchParams.get('layout'), 'list')
  await page.locator('#next').click()
  assert.deepEqual(await page.locator('#grid.list strong').allTextContents(), [
    'Mesa',
    'Clover Cup',
    'Apex Sprint GP',
  ])
  await page.locator('#previous').click()
  const link = page.locator('#grid.list a').nth(15)
  await link.scrollIntoViewIfNeeded()
  assert.ok(await page.evaluate(() => window.scrollY > 0))
  await link.click()
  await page.waitForSelector('#detail:not([hidden])')
  await page.goBack()
  await link.waitFor()
  assert.equal(page.url(), url.href)
  await page.waitForFunction(() => {
    const link = document.querySelectorAll('#grid.list a')[15]
    const rect = link.getBoundingClientRect()
    return rect.top >= 0 && rect.bottom <= innerHeight
  })
})

test('Explore, saved games and direct links share only the three published games', async (t) => {
  const { page, api } = await open(t)
  api.data.games = games.slice(0, 3)
  await page.goto(origin + '/discover/')
  await page.waitForSelector('#grid a')
  assert.equal(await page.locator('#grid a').count(), 3)
  assert.ok(await page.locator('#pages').isHidden())
  await page.locator('#grid .bookmark').first().press('Space')
  await page.locator('#explore-link').click()
  await page.waitForSelector('#explore .rowgrid .game-card')
  assert.deepEqual(
    (await page.locator('#explore .rowgrid strong').allTextContents()).sort(),
    titles.slice(0, 3),
  )
  await page.locator('#saved-link').click()
  await page.waitForSelector('#grid a')
  assert.equal(await page.locator('#grid strong').textContent(), games[0].title)
  await page.locator('#grid a').click()
  await page.waitForSelector('#detail .bookmark[aria-pressed="true"]')
  await page.locator('#back').click()
  await page.waitForSelector('#grid a')
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'saved')
  await page.reload()
  await page.waitForSelector('#grid .bookmark[aria-pressed="true"]')
  assert.equal(await page.locator('#grid strong').textContent(), games[0].title)
  api.data.games = games.slice(1, 3)
  await page.reload()
  await page.waitForSelector('#count')
  assert.equal(await page.locator('#grid a').count(), 0)
})

test('Spotlights follow the selected game and disappear on removal or replacement', async (t) => {
  const { page, api } = await open(t)
  const apex = { ...games[0], id: '1494730904', repository: 'ThePickle31/Apex-Sprint-GP' }
  const clover = {
    ...games[1],
    id: '1501479380',
    repository: 'ThePickle31/Clover-Cup',
    cover: {
      path: 'cover.png',
      sha256: '2c63cd8447728af4af43bee1e2a6a0d803f5c16a72c5e85537a70c83d46ccc52',
    },
  }
  api.data.games = [apex, clover, games[2]]
  await page.goto(origin + '/discover/?tab=explore')
  const action = page.locator('#stage .action')
  assert.equal(await action.getAttribute('href'), '?game=' + apex.id)
  await page.locator('#carousel button').last().press('Enter')
  assert.equal(await action.getAttribute('href'), '?game=' + clover.id)
  api.data.games = [{ ...clover, cover: games[2].cover }, games[2]]
  await page.reload()
  await page.waitForSelector('#explore .game-card')
  assert.equal(await page.locator('#stage').count(), 0)
  assert.equal(await page.locator('#explore .game-card').count(), 2)
})

test('Narrow screens filter by keyboard and touch without overflowing long game names', async (t) => {
  const { page, api } = await open(t, 320, 568)
  const long = { ...games[0], title: 'W'.repeat(64), repository: 'x'.repeat(39) + '/game' }
  api.data.games = [long, ...games.slice(1)]
  await page.goto(origin + '/discover/')
  await page.locator('#filters-open').tap()
  await page.waitForSelector('#filters-dialog[open]')
  await page.locator('#genres input[value="Racing"]').press('Space')
  await page.locator('#apply').tap()
  assert.ok(await page.locator('#filters-dialog').isHidden())
  assert.equal(await page.locator('#grid strong').textContent(), long.title)
  await fits(page)
  await page.locator('[data-layout="list"]').tap()
  await page.waitForSelector('#grid.list a')
  await fits(page)
})

for (const close of [false, true]) {
  test(
    'Play and Download share one verified read with the player ' + (close ? 'closed' : 'open'),
    async (t) => {
      const { page, api } = await open(t)
      const gate = Promise.withResolvers()
      api.hold = gate.promise
      await page.goto(origin + '/discover/?game=1')
      const downloading = page.waitForEvent('download')
      const requested = page.waitForRequest((r) => r.url().endsWith(rom.sha256))
      await page.locator('#save').click()
      await requested
      await page.locator('#play').click()
      await page.waitForSelector('#player[data-state=loading]')
      if (close) {
        await page.locator('#player .close').click()
        await page.waitForSelector('#player', { state: 'hidden' })
      }
      gate.resolve()
      const download = await downloading
      assert.deepEqual(readFileSync(await download.path()), files.get(rom.sha256))
      if (close) await page.locator('#play').click()
      await page.waitForSelector('#player[data-state=playing]')
      assert.equal(api.requests.filter((path) => path.endsWith(rom.sha256)).length, 1)
    },
  )
}

test('A shared bad ROM cannot play or download and retry verifies a fresh read', async (t) => {
  const { page, api } = await open(t)
  const gate = Promise.withResolvers()
  api.hold = gate.promise
  api.bad.add(rom.sha256)
  let downloads = 0
  page.on('download', () => downloads++)
  await page.goto(origin + '/discover/?game=1')
  await page.locator('#save').click()
  await page.locator('#play').click()
  gate.resolve()
  await page.waitForSelector('#player[data-state=error]')
  await page.waitForSelector('#problem:not(:empty)', { state: 'attached' })
  assert.equal(downloads, 0)
  assert.equal(api.requests.filter((path) => path.endsWith(rom.sha256)).length, 1)
  api.bad.clear()
  await page.locator('#retry').click()
  await page.waitForSelector('#player[data-state=playing]')
  assert.equal(api.requests.filter((path) => path.endsWith(rom.sha256)).length, 2)
})

test('Reject corrupt artwork and ROMs, recover and submit a report once', async (t) => {
  const { page, api } = await open(t, 390, 844)
  api.bad = new Set(files.keys())
  let downloads = 0
  page.on('download', () => downloads++)
  await page.goto(origin + '/discover/')
  await page.waitForSelector('#grid img.missing')
  assert.equal(await page.locator('#grid img[src]').count(), 0)
  await page.locator('#grid a').first().click()
  await page.waitForSelector('#cover.missing')
  await page.waitForSelector('#gallery img.missing')
  assert.equal(await page.locator('#gallery img[src], #cover[src]').count(), 0)
  await page.locator('#save').click()
  await page.waitForSelector('#problem:not(:empty)')
  assert.equal(downloads, 0)
  await page.locator('#play').click()
  await page.waitForSelector('#player[data-state=error]')
  api.bad.clear()
  await page.locator('#retry').click()
  await page.waitForSelector('#player[data-state=playing]')
  await page.locator('#player .close').click()
  await page.locator('#flag').click()
  await page.locator('#reason').selectOption({ label: 'Other' })
  await page.locator('#details').fill('Test details')
  api.status = 503
  await page.locator('[type=submit]').click()
  await page.waitForSelector('#report [role=alert]:not(:empty)')
  api.status = 200
  await page.locator('[type=submit]').click()
  await page.waitForSelector('#flag:disabled')
  assert.deepEqual(api.reports[1], { id: '1', reason: 'Other', details: 'Test details' })
})

test('Invalid catalogue, missing game and untrusted metadata', async (t) => {
  const { page, api } = await open(t)
  api.data = { format: 2, games }
  await page.goto(origin + '/discover/')
  await page.waitForSelector('#reload')
  api.data = {
    format: 1,
    games: [
      { ...games[0], repository: 'evil/../../bad' },
      { ...games[1], title: '<img src=x onerror=alert(1)>' },
    ],
  }
  await page.locator('#reload').click()
  await page.waitForSelector('#grid strong')
  assert.equal(await page.locator('#grid strong').textContent(), api.data.games[1].title)
  api.legacy = true
  await page.goto(origin + '/discover/?game=1')
  await page.getByText('Game unavailable').waitFor()
  assert.ok(await page.locator('#play').isHidden())
})

test('Long metadata and a touch player without native fullscreen', async (t) => {
  const { page, api } = await open(t, 320, 568)
  api.data = {
    format: 1,
    games: [
      {
        ...games[0],
        title: 'M'.repeat(64),
        description: 'W'.repeat(500),
        repository: 'x'.repeat(39) + '/game',
        screenshots: [screenshots[0]],
      },
    ],
  }
  await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
  await page.goto(origin + '/discover/?game=1')
  await page.waitForSelector('#gallery button:enabled')
  await fits(page)
  await page.locator('#play').tap()
  await page.waitForSelector('#player[data-state=playing]')
  await page.locator('#fullscreen').tap()
  await page.waitForSelector('#player.expanded')
  await page.locator('[data-key=start]').tap()
  await page.locator('#fullscreen').tap()
  await page.locator('#player .close').tap()
  await page.waitForSelector('#player', { state: 'hidden' })
})

test('When SHA-256 is unavailable, neither the images nor the ROM are usable', async (t) => {
  const { page } = await open(t)
  await page.addInitScript(() => Object.defineProperty(crypto, 'subtle', { value: undefined }))
  await page.goto(origin + '/discover/?game=1')
  await page.waitForSelector('#cover.missing')
  await page.waitForSelector('#gallery img.missing')
  await page.locator('#save').click()
  await page.waitForSelector('#problem:not(:empty)')
  await page.locator('#play').click()
  await page.waitForSelector('#player[data-state=error]')
})

test('Discovery updates on return and while visible without losing the search or reloading covers', async (t) => {
  const { page, api } = await open(t)
  await page.clock.install()
  await page.goto(origin + '/discover/?q=ap&genre=Racing&sort=reverse')
  await page.waitForSelector('#grid img[src]')
  await page.locator('#grid a').focus()
  const reads = () => api.requests.filter((path) => path === '/catalogue.json').length
  const covers = () => api.requests.filter((path) => path.startsWith('/assets/')).length
  const visible = (value) =>
    page.evaluate((show) => {
      Object.defineProperty(document, 'hidden', { value: !show, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }, value)
  await visible(false)
  await page.clock.fastForward(36_100)
  assert.equal(reads(), 1)
  const added = { ...games[0], id: '44', title: 'Zap' }
  api.data = { format: 1, games: [...games, added] }
  await visible(true)
  await page.waitForSelector('#grid a[href="?game=44"] img[src]')
  assert.deepEqual(await page.locator('#grid strong').allTextContents(), ['Zap', 'Apex Sprint GP'])
  assert.equal(await page.locator('#grid a:focus strong').textContent(), 'Apex Sprint GP')
  assert.equal(covers(), 2)
  assert.equal(page.url(), origin + '/discover/?q=ap&genre=Racing&sort=reverse')
  api.data = { format: 1, games }
  await page.clock.fastForward(36_100)
  await page.waitForSelector('#grid .game-card:nth-child(2)', { state: 'detached' })
  assert.equal(covers(), 2)
  api.data = { format: 1, games: [{ ...games[0], title: 'Apex II' }] }
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
  })
  await page.getByText('Apex II').waitFor()
  assert.equal(reads(), 4)
})

test('Refresh keeps matching revisions and picks up a changed or removed list', async (t) => {
  const { page, api } = await open(t)
  const revision = 'c'.repeat(64)
  api.data = { format: 1, games: [games[0]], revision }
  await page.clock.install()
  await page.goto(origin + '/discover/')
  await page.waitForSelector('#grid img[src]')
  const poll = async (ms = 36_100) => {
    const done = page.waitForResponse((res) => res.url().includes('?since='))
    await page.clock.fastForward(ms)
    return (await done).json()
  }
  assert.deepEqual(await poll(), { format: 1, revision, unchanged: true })
  assert.equal(api.queries.at(-1), '?since=' + revision + '&view=cards&offset=0&index=1')
  assert.equal(await page.locator('#grid strong').textContent(), games[0].title)
  api.data = { format: 1, games: [], revision: 'd'.repeat(64) }
  const reads = api.queries.length
  await page.clock.fastForward(40_000)
  assert.equal(api.queries.length, reads)
  await poll(33_000)
  await page.waitForSelector('#grid a', { state: 'detached' })
  await poll()
  assert.equal(api.queries.at(-1), '?since=' + api.data.revision + '&view=cards&offset=0&index=1')
})

test('Details request one game and reuse only verified artwork after navigation', async (t) => {
  const { page, api } = await open(t)
  const cover = games[0].cover.sha256
  const reads = () => api.requests.filter((p) => p === '/assets/1/' + cover).length
  await page.goto(origin + '/discover/?genre=Racing')
  await page.waitForFunction(() =>
    Object.keys(sessionStorage).some((k) => k.startsWith('discover:art:')),
  )
  await page.locator('#grid a').click()
  await page.waitForSelector('#cover[src]')
  assert.equal(api.queries.at(-1), '?game=1')
  assert.equal(reads(), 1)
  await page.evaluate((hash) => sessionStorage.setItem('discover:art:1:' + hash, 'AAAA'), cover)
  await page.reload()
  await page.waitForSelector('#cover[src]')
  assert.equal(reads(), 2)
  api.data = { format: 1, games: [] }
  await page.reload()
  await page.getByText('Game unavailable').waitFor()
  assert.equal(await page.locator('#cover[src]').count(), 0)
  assert.equal(reads(), 2)
})

async function blockSessionStorage(page) {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new Error('Storage disabled')
      },
    }),
  )
}

test('Blocked session storage leaves verified artwork usable', async (t) => {
  const { page } = await open(t)
  await blockSessionStorage(page)
  await page.goto(origin + '/discover/?game=1')
  await page.waitForSelector('#cover[src]')
  await page.waitForSelector('#gallery button:enabled')
})

test('A previously played cartridge cannot be downloaded after unlisting', async (t) => {
  const { page, api } = await open(t)
  await page.goto(origin + '/discover/?game=1')
  await page.locator('#play').click()
  await page.waitForSelector('#player[data-state=playing]')
  api.data = { format: 1, games: [] }
  await page.locator('#player .close').click()
  await page.locator('#save').click()
  await page.waitForSelector('#problem:not(:empty)')
  assert.deepEqual(api.queries, ['?game=1', '?game=1'])
  assert.equal(api.requests.filter((p) => p.endsWith(rom.sha256)).length, 1)
})

test('Compact cards retry visible artwork after a transient failure', async (t) => {
  const { page, api } = await open(t)
  const { id, title, repository, genre, cover } = games[0]
  api.data = {
    format: 1,
    revision: 'b'.repeat(64),
    total: 1,
    games: [{ id, title, repository, genre, cover }],
  }
  api.bad.add(cover.sha256)
  await page.clock.install()
  await page.goto(origin + '/discover/')
  await page.waitForSelector('#grid img.missing')
  api.bad.clear()
  await page.clock.fastForward(2500)
  await page.waitForSelector('#grid img[src]:not(.missing)')
  assert.equal(api.queries[0], '?view=cards&offset=0&page=1')
})

test('Grid batches only visible missing covers, verifies each and retries failed slots individually', async (t) => {
  const { page, api } = await open(t)
  api.data = { format: 1, games: games.slice(0, 5), batchCovers: true }
  api.badSlots.add('1:' + games[0].cover.sha256)
  // The first uncached results after typing must still share a batch.
  await page.goto(origin + '/discover/?q=absent')
  await page.waitForSelector('#reset')
  await page.locator('#search').fill('')
  await page.waitForSelector('#grid a[href="?game=1"] img.missing')
  await page.waitForSelector('#grid a[href="?game=1"] img[src]')
  assert.ok(api.batches.some(({ keys }) => keys.length > 1))
  assert.ok(api.batches.every(({ game, keys }) => !game && keys.length <= 8))
  assert.equal(await page.locator('#grid img[src]').count(), 5)
  assert.deepEqual(
    api.requests.filter((path) => path.startsWith('/assets/')),
    ['/assets/1/' + games[0].cover.sha256],
  )
})

test('Details batch only artwork for the requested game and isolate a corrupt screenshot', async (t) => {
  const { page, api } = await open(t)
  const game = { ...games[0], id: '123' }
  const art = [game.cover, ...game.screenshots]
  const bad = game.screenshots[1].sha256
  api.data = { format: 1, games: [game], batchArtwork: true }
  api.badSlots.add('123:' + bad)
  await page.clock.install()
  await page.goto(origin + '/discover/?game=123')
  await page.waitForSelector('#gallery button:nth-child(2):disabled img.missing:not([src])')
  await page.waitForSelector('#cover[src]')
  await page.waitForFunction(() => document.querySelectorAll('#gallery button:enabled').length === 2)
  assert.deepEqual(api.queries, ['?game=123'])
  assert.deepEqual(api.batches, [{ game: '123', keys: art.map((asset) => '123:' + asset.sha256) }])
  assert.deepEqual(api.requests, ['/catalogue.json', '/covers'])
  await page.clock.fastForward(2500)
  await page.waitForSelector('#gallery button:nth-child(2):enabled img[src]')
  assert.deepEqual(api.requests, ['/catalogue.json', '/covers', '/assets/123/' + bad])
  assert.deepEqual(
    await page.locator('#cover, #gallery img').evaluateAll((images) => images.map((img) => img.src)),
    art.map((asset) => 'data:image/png;base64,' + files.get(asset.sha256).toString('base64')),
  )
})

test('Older Workers advertising only grid batches still serve individual gallery images', async (t) => {
  const { page, api } = await open(t)
  api.data.batchCovers = true
  await page.goto(origin + '/discover/?game=1')
  await page.waitForSelector('#cover[src]')
  await page.waitForFunction(() => document.querySelectorAll('#gallery button:enabled').length === 3)
  assert.deepEqual(api.batches, [])
  assert.deepEqual(
    api.requests.slice(1).sort(),
    [games[0].cover, ...screenshots].map((asset) => '/assets/1/' + asset.sha256).sort(),
  )
})

test('Rate-limited batches do not trigger individual retries for 20 visible covers', async (t) => {
  const { page, api } = await open(t, 1280, 2000)
  api.data = { format: 1, games: games.slice(0, 20), batchCovers: true }
  api.retryAfter = '60'
  await page.clock.install()
  await page.goto(origin + '/discover/')
  await page.waitForFunction(() => document.querySelectorAll('#grid img.missing').length === 20)
  assert.equal(api.batches.length, 3)
  assert.ok(api.batches.every(({ keys }) => keys.length <= 8))
  assert.deepEqual(
    api.batches.flatMap(({ keys }) => keys).sort(),
    api.data.games.map((game) => game.id + ':' + game.cover.sha256).sort(),
  )
  // Advance beyond both normal retry windows, including jitter.
  await page.clock.runFor(7700)
  assert.deepEqual(api.requests, ['/catalogue.json', '/covers', '/covers', '/covers'])
})

test('Revisiting the first of eight pages reuses verified covers until their digests change', async (t) => {
  const { page, api } = await open(t, 1280, 2000)
  await blockSessionStorage(page)
  // Keep all 160 entries well within the 1 MiB budget, even after base64 encoding.
  const cards = compactCards(160).map((card) => ({ ...card, cover: games[4].cover }))
  api.data = {
    format: 1,
    revision: 'a'.repeat(64),
    total: cards.length,
    games: cards,
    batchCovers: true,
  }
  const loaded = () =>
    page.waitForFunction(() => {
      const images = [...document.querySelectorAll('#grid img')]
      return images.length === 20 && images.every((img) => img.complete && img.naturalWidth === 160)
    })
  await page.goto(origin + '/discover/')
  await loaded()
  for (let i = 1; i < 8; i++) {
    await page.locator('#next').click()
    await loaded()
  }
  assert.deepEqual(
    api.batches.flatMap(({ keys }) => keys).sort(),
    cards.map((card) => card.id + ':' + card.cover.sha256).sort(),
  )
  const before = api.requests.length
  await page.locator('#pages button[data-page="1"]').click()
  await loaded()
  assert.equal(api.requests.length, before)

  const first = '#grid a[href="?game=1"] img'
  const previous = await page.locator(first).getAttribute('src')
  api.data.revision = 'b'.repeat(64)
  cards[0] = { ...cards[0], cover: games[0].cover }
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'))
    window.dispatchEvent(new Event('focus'))
  })
  await page.waitForFunction(
    ([selector, src]) => {
      const image = document.querySelector(selector)
      return image?.naturalWidth === 160 && image.src !== src
    },
    [first, previous],
  )
  assert.deepEqual(api.requests.slice(before), ['/catalogue.json', '/covers'])
  assert.deepEqual(api.batches.at(-1).keys, ['1:' + games[0].cover.sha256])
})
