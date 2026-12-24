import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openSite, site } from './open.mjs'

const games = {
  'apex-sprint-gp': ['Apex Sprint GP', 'A top-down racing cup with four cars'],
  'starling-patrol': ['Starling Patrol', 'A little bird against the storm clouds'],
  'clover-cup': ['Clover Cup', 'A horse racing cup against three rivals'],
}
const slugs = Object.keys(games)
const platformer = 'A platformer that runs down the page'
const sizes = [
  [1280, 800],
  [390, 844],
]
const open = async (t, width, height, options) => {
  const page = await openSite(t, width, height, { touch: width < 600, ...options })
  page.setDefaultTimeout(10000)
  return page
}
const center = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
const pick = (page, slug, row = '.game') =>
  page.locator(row).getByRole('button', { name: games[slug][0] }).click()
const entered = (page, slug) => page.waitForSelector('main[data-world="' + slug + '"]')
const state = (page) =>
  page.evaluate(() => {
    const pressed = (row) =>
      [...document.querySelectorAll(row)].map((button) => button.ariaPressed === 'true')
    return {
      world: document.querySelector('main').dataset.world,
      hash: location.hash,
      idea: document.querySelector('.card.idea .typing').dataset.text,
      shelf: pressed('.game button').indexOf(true),
      handheld: pressed('.again button').indexOf(true),
    }
  })
const expected = (slug) => ({
  world: slug,
  hash: slug && '#' + slug,
  idea: games[slug]?.[1] ?? platformer,
  shelf: slugs.indexOf(slug),
  handheld: slugs.indexOf(slug),
})
/** A small picture of what is behind the page, once it has finished fading. */
const backdrop = async (page) => {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.backdrop > div')].every(
      ({ children }) => children.length === 1 && getComputedStyle(children[0]).opacity === '1',
    ),
  )
  return page.evaluate(() =>
    [...document.querySelectorAll('.backdrop canvas')].map((sheet) => {
      const small = document.createElement('canvas')
      small.width = small.height = 64
      small.getContext('2d').drawImage(sheet, 0, 0, 64, 64)
      return small.toDataURL()
    }),
  )
}
/** The backdrop once this sheet of it is no longer the one given. */
const repainted = async (page, before, i) => {
  const deadline = Date.now() + 10000
  for (;;) {
    const sheets = await backdrop(page)
    if (sheets[i] !== before[i]) return sheets
    assert.ok(Date.now() < deadline, 'The backdrop did not change')
  }
}
const plays = async (page, slug) => {
  await page.waitForSelector('#player[data-state=playing]')
  assert.equal(await page.locator('#game-title').textContent(), games[slug][0])
  assert.equal(await page.locator('#download').getAttribute('href'), '/roms/' + slug + '.gbc')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#player', { state: 'hidden' })
}

for (const [width, height] of sizes) {
  test('Picking a cartridge turns the page into its game at ' + width, async (t) => {
    const page = await open(t, width, height)
    await center(page, '.picks')
    const launch = page.locator('.shelf .launch')
    assert.ok(await launch.isHidden())
    const seen = [await backdrop(page)]
    const top = await page.evaluate(() => scrollY)
    for (const slug of slugs) {
      await pick(page, slug)
      await entered(page, slug)
      assert.deepEqual(await state(page), expected(slug))
      assert.equal(await page.evaluate(() => scrollY), top)
      seen.push(await backdrop(page))
      await launch.click()
      await plays(page, slug)
    }
    for (const part of [0, 1]) assert.equal(new Set(seen.map((sheets) => sheets[part])).size, 4)
    await pick(page, slugs.at(-1))
    await entered(page, '')
    assert.deepEqual(await state(page), expected(''))
    assert.deepEqual(await backdrop(page), seen[0])
    assert.ok(await launch.isHidden())
  })

  test('Going down the page draws, builds and changes every world at ' + width, async (t) => {
    const page = await open(t, width, height, { reduce: true })
    for (const slug of ['', ...slugs]) {
      await center(page, '.picks')
      if (slug) await pick(page, slug)
      await entered(page, slug)
      const sketch = await backdrop(page)
      await center(page, '.card.questions')
      const built = await repainted(page, sketch, 1)
      await center(page, '.card.change')
      const changed = await repainted(page, built, 1)
      assert.equal(new Set([sketch, built, changed].map((sheets) => sheets[1])).size, 3, slug)
    }
  })

  test('The cartridge can be changed and played at the handheld at ' + width, async (t) => {
    const page = await open(t, width, height)
    await center(page, '.device')
    const { device, side } = { device: page.locator('.device'), side: page.locator('.side .launch') }
    assert.ok(await side.isHidden())
    const top = await page.evaluate(() => scrollY)
    for (const slug of ['clover-cup', 'starling-patrol']) {
      await pick(page, slug, '.again')
      await entered(page, slug)
      assert.deepEqual(await state(page), expected(slug))
      assert.equal(await page.evaluate(() => scrollY), top)
      assert.ok(await page.locator('.live').isVisible())
      assert.equal(await page.locator('.rom').getAttribute('href'), '/roms/' + slug + '.gbc')
      await (slug === 'clover-cup' ? side : device).click()
      await plays(page, slug)
    }
    await pick(page, 'starling-patrol', '.again')
    await entered(page, '')
    assert.ok(await side.isHidden())
    assert.ok(await page.locator('.live').isHidden())
    const name = await device.evaluate((button) => {
      button.click()
      return button.ariaLabel
    })
    await plays(
      page,
      slugs.find((slug) => name.endsWith(games[slug][0])),
    )
  })

  test('The picked world survives rotation and a new sky at ' + width, async (t) => {
    const page = await open(t, width, height, { path: '#clover-cup' })
    await entered(page, 'clover-cup')
    const before = await backdrop(page)
    await page.setViewportSize({ width: height, height: width })
    await page.waitForFunction((width) => innerWidth === width, height)
    await page.setViewportSize({ width, height })
    await page.waitForFunction((width) => innerWidth === width, width)
    await page.locator('.pixels').getByRole('button', { name: 'Moonlight' }).click()
    await page.waitForSelector('[data-sky="1"]')
    assert.deepEqual(await state(page), expected('clover-cup'))
    assert.deepEqual(await backdrop(page), before)
  })
}

test('Only the last of several quick picks counts', async (t) => {
  const page = await open(t, 1280, 800)
  await center(page, '.picks')
  await page.evaluate(() => {
    for (const i of [1, 2, 0]) document.querySelectorAll('.game button')[i].click()
  })
  await entered(page, 'apex-sprint-gp')
  await backdrop(page)
  assert.deepEqual(await state(page), expected('apex-sprint-gp'))
})

test('A link opens the page as its game, and an unknown one as the platformer', async (t) => {
  const page = await open(t, 1280, 800, { path: '#starling-patrol' })
  await entered(page, 'starling-patrol')
  assert.deepEqual(await state(page), expected('starling-patrol'))
  await page.evaluate(() => (location.hash = 'clover-cup'))
  await entered(page, 'clover-cup')
  assert.deepEqual(await state(page), expected('clover-cup'))
  await page.goto('about:blank')
  await page.goto(site + '?from=here#nothing')
  await page.waitForSelector('main.ready')
  await backdrop(page)
  assert.equal((await state(page)).world, '')
  await pick(page, 'apex-sprint-gp')
  await entered(page, 'apex-sprint-gp')
  assert.equal(page.url(), site + '?from=here#apex-sprint-gp')
  await pick(page, 'apex-sprint-gp')
  await entered(page, '')
  assert.equal(page.url(), site + '?from=here')
})

test('Nothing is fetched for a game before its cartridge is in view', async (t) => {
  const asked = []
  const page = await open(t, 1280, 800, {
    prepare: (page) => page.on('request', (request) => asked.push(request.url())),
  })
  const sheets = () => asked.filter((url) => /\/(park|sky|cup|stage|race-1)-[^/]*\.png$/.test(url))
  await backdrop(page)
  assert.deepEqual(sheets(), [])
  await center(page, '.picks')
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => /\/cup-/.test(r.name)),
  )
  assert.ok(sheets().length)
})

test('Every look repaints its game, and Apex wears it on the cartridge', async (t) => {
  const page = await open(t, 1280, 800, { reduce: true })
  for (const slug of slugs) {
    await center(page, '.picks')
    await pick(page, slug)
    await entered(page, slug)
    await center(page, '.card.look')
    let sheets = await backdrop(page)
    const seen = new Set([sheets[0]])
    const usual = slug === 'apex-sprint-gp' ? 1 : 0
    for (const i of [1, 2, 3].map((n) => (usual + n) % 3)) {
      const look = page.locator('.card.look button').nth(i)
      await look.click()
      await page.waitForFunction(
        (i) => document.querySelectorAll('.card.look button')[i].ariaPressed === 'true',
        i,
      )
      sheets = await repainted(page, sheets, 0)
      seen.add(sheets[0])
      const shown = await look.locator('img').getAttribute('src')
      const covers = await page
        .locator(':is(.game, .again button) [src]:nth-child(2)')
        .evaluateAll((all) => all.map((cover) => cover.getAttribute('src')))
      assert.equal(covers.filter((cover) => cover === shown).length, slug === 'apex-sprint-gp' ? 2 : 0)
    }
    assert.equal(seen.size, 3, slug)
  }
})

test('With reduced motion a picked game is simply there, with its words written out', async (t) => {
  const page = await open(t, 1280, 800, { reduce: true })
  await center(page, '.picks')
  await pick(page, 'apex-sprint-gp')
  await entered(page, 'apex-sprint-gp')
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
  const sketch = await backdrop(page)
  await center(page, '.card.idea')
  await page.waitForFunction(
    (idea) => document.querySelector('.card.idea .on').textContent === idea,
    games['apex-sprint-gp'][1],
  )
  await repainted(page, sketch, 1)
})

for (const [width, height] of [...sizes, [844, 390], [2560, 1080]])
  test('No world scrolls sideways or hides who leads it at ' + width + '×' + height, async (t) => {
    const page = await open(t, width, height, { reduce: true, touch: width < 900 })
    for (const slug of ['', ...slugs]) {
      await center(page, '.picks')
      if (slug) await pick(page, slug)
      await entered(page, slug)
      const wide = await page.evaluate(async () => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const end = document.documentElement.scrollHeight - innerHeight
        for (let y = 0; y < end; y += innerHeight) {
          scrollTo(0, y)
          await frame()
          await frame()
        }
        return document.documentElement.scrollWidth
      })
      assert.equal(wide, width, slug)
    }
  })

for (const [name, prepare] of [
  ['has no canvas for workers', (page) => page.addInitScript(() => delete window.OffscreenCanvas)],
  [
    'cannot paint in a worker',
    (page) =>
      page.addInitScript(() => {
        window.Worker = class {
          postMessage() {
            setTimeout(() => this.onmessage({ data: null }))
          }
          terminate() {}
        }
      }),
  ],
])
  test('The page paints its own worlds in a browser that ' + name, async (t) => {
    const page = await open(t, 1280, 800, { prepare })
    const before = await backdrop(page)
    await center(page, '.picks')
    await pick(page, 'clover-cup')
    await entered(page, 'clover-cup')
    const after = await backdrop(page)
    assert.notEqual(after[0], before[0])
    assert.notEqual(after[1], before[1])
  })

test('A game that cannot load leaves the platformer, and can be picked again', async (t) => {
  let failed = 0
  const damaged = (route) => {
    failed++
    return route.fulfill({ contentType: 'image/png', body: 'damaged' })
  }
  const page = await open(t, 1280, 800, {
    path: '#clover-cup',
    prepare: (page) => page.route('**/cup-*.png', damaged),
  })
  await backdrop(page)
  assert.equal((await state(page)).world, '')
  await center(page, '.picks')
  const before = failed
  await pick(page, 'clover-cup')
  while (failed === before) await page.waitForTimeout(50)
  await page.waitForTimeout(200)
  assert.equal((await state(page)).world, '')
  await page.unroute('**/cup-*.png')
  await pick(page, 'clover-cup')
  await entered(page, 'clover-cup')
})
