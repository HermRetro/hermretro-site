import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFile } from 'node:fs/promises'
import { browser, hold, openSite } from './open.mjs'
import { missingPages, variant } from './variant.mjs'
import { COMING_SOON } from '../vite.config.js'
import { checkArrival, checkScreen, checkTouchPlay, checkCampfires, enterWorld } from './journeys.mjs'
import { measure } from '../src/layout.ts'
import { makeRoute } from '../src/route.js'
import { plan } from '../src/plan.js'
import { stops } from '../src/worlds/walk/map.js'
import portrait from '../src/character/portrait.json' with { type: 'json' }

const { game, postcard } = await missingPages()
const released = COMING_SOON ? await variant({ comingSoon: false }) : 'dist'
function openReleased(t, width, height, options) {
  return openSite(t, width, height, { ...options, directory: released })
}

for (const [width, height, dpr] of [
  [1440, 900, 1],
  [390, 844, 3],
  [320, 568, 2],
  [844, 390, 2],
  [568, 320, 2],
  [2560, 1080, 1],
  [768, 1024, 2],
  [3840, 2160, 1],
  [3440, 1440, 1],
  [5120, 1440, 1],
  [1080, 1920, 1],
]) {
  test('Layout ' + width + '×' + height, async (t) => {
    const page = await openReleased(t, width, height, { dpr })
    const bounds = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      ready: [...document.images].every(
        (img) => (img.loading === 'lazy' && !img.complete) || img.naturalWidth > 0,
      ),
      hero: document.querySelector('h1').getBoundingClientRect().toJSON(),
      avatar: document.querySelector('#avatar').getBoundingClientRect().toJSON(),
      size: document.querySelector('#avatar').width,
    }))
    assert.ok(
      await page.evaluate(() => {
        const canvas = document.querySelector('#level')
        return canvas.getBoundingClientRect().height < innerHeight * 1.25
      }),
    )
    assert.equal(bounds.width, width)
    assert.equal(bounds.ready, true)
    assert.equal(bounds.size % 104, 0)
    assert.ok(bounds.hero.x >= 0 && bounds.hero.right <= width && bounds.hero.bottom <= height)
    assert.ok(
      bounds.avatar.bottom - (10 * bounds.size) / 104 / dpr <= height,
      JSON.stringify(bounds.avatar),
    )
    await hold(page)
    await page.locator('.copy .install').click()
    assert.ok(await page.locator('#install').isVisible())
    await page.keyboard.press('Escape')
    await page.locator('.nav [data-link=games]').click()
    await page.waitForFunction(() => scrollY > 0)
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForFunction(() => {
      const avatar = document.querySelector('#avatar').getBoundingClientRect()
      return avatar.top > 0 && avatar.bottom < innerHeight
    })
    assert.ok(
      await page.evaluate(() => {
        // The widest of the usual system fonts.
        document.querySelector('.needs').style.fontFamily = 'DejaVu Sans'
        const [girl, label] = ['#avatar', '.needs'].map((s) =>
          document.querySelector(s).getBoundingClientRect(),
        )
        const side = girl.width / 4
        return girl.left + side > label.right || girl.top > label.bottom
      }),
      'She stands in front of the label',
    )
    await page.locator('.top').click()
    await page.waitForFunction(() => scrollY === 0)
  })
}
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test('Scroll, catch up and dance once at ' + width, async (t) => {
    const page = await openSite(t, width, height, { controlTime: true })
    await checkArrival(page)
  })
}

for (const [platform, manual] of [
  ['X11; Linux x86_64', true],
  ['X11; Linux aarch64', true],
  ['Macintosh; Intel Mac OS X 10_15_7', false],
  ['Windows NT 10.0; Win64; x64', false],
  ['Linux; Android 14', false],
  ['X11; CrOS x86_64', false],
]) {
  test('Install options on ' + platform, async (t) => {
    const page = await openReleased(t, 1280, 800, { userAgent: 'Mozilla/5.0 (' + platform + ')' })
    await page.locator('.copy .install').click()
    const actions = page.locator('#install-actions > *')
    const open = 'Open Hermes Desktop ↗'
    const copy = 'Copy repository URL'
    const guide = 'Installation guide'
    assert.deepEqual(await actions.allTextContents(), manual ? [copy, guide, open] : [open, copy, guide])
    assert.equal(await page.locator('#install-actions .action').textContent(), manual ? copy : open)
    await page.locator('#install .close').press('Tab')
    assert.ok(await actions.first().evaluate((el) => el === document.activeElement))
  })
}

test('Install links and both clipboard paths', async (t) => {
  const page = await openReleased(t, 320, 568)
  const repo = 'https://github.com/HermRetro/hermretro'
  await page.locator('.copy .install').click()
  assert.equal(
    await page.locator('#install-actions a').getAttribute('href'),
    'hermes://plugin/install?repo=HermRetro/hermretro&enable=1',
  )
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    }),
  )
  await page.locator('#copy').click()
  assert.equal(await page.evaluate(() => window.copied), repo)
  await page.getByRole('dialog', { name: 'Installation guide' }).waitFor()
  assert.equal(await page.locator('#guide-copy').textContent(), 'Copied')
  assert.equal(page.url(), 'https://site.test/')
  assert.equal(await page.locator('#install-guide code').textContent(), repo)
  await page.evaluate(() => (window.copied = null))
  await page.locator('#guide-copy').click()
  assert.equal(await page.evaluate(() => window.copied), repo)
  await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(Error('blocked'))))
  await page.locator('#guide-copy').click()
  assert.equal(await page.evaluate(() => getSelection().toString()), repo)
  await page.locator('#guide-back').click()
  assert.ok(await page.locator('#copy').evaluate((button) => button === document.activeElement))
  await page.locator('#copy').click()
  await page.locator('#install-guide').waitFor()
  assert.equal(await page.locator('#guide-copy').textContent(), 'Copy')
  assert.equal(await page.evaluate(() => getSelection().toString()), repo)
  assert.ok(await page.locator('#install').evaluate((el) => el.scrollWidth <= el.clientWidth))
})

test('Touch play, rotate, brake, mute, gamepad and keyboard', async (t) => {
  const page = await openSite(t, 390, 844, { dpr: 2, touch: true })
  await checkTouchPlay(page)
})

test('Portrait tablets keep the guide below the handheld and in view', async (t) => {
  const page = await openSite(t, 768, 1024)
  await page.locator('.device').click()
  await page.waitForSelector('#player[data-state=playing] img')
  await page
    .locator('.handheld')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const device = await page.locator('.handheld').boundingBox()
  const guide = await page.locator('.guide').boundingBox()
  assert.ok(device.y >= 0 && device.y + device.height <= guide.y)
  assert.ok(guide.y + guide.height <= 1024)
})

test('The Chromatic buttons and keyboard guide follow the same inputs', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.locator('.skin').nth(2).click()
  await page.waitForSelector('.skin:nth-child(3)[aria-pressed="true"]')
  await page.locator('.device').click()
  await page.waitForSelector('#player[data-state=playing] img[src*="nous-black"]')
  assert.ok(await page.getByText('Click the device buttons').isVisible())
  const canvas = page.locator('#player canvas')
  const initial = await canvas.evaluate((el) => el.toDataURL())
  const start = page.locator('[data-key=start]')
  await start.hover()
  await page.mouse.down()
  await page.waitForSelector('[data-key=start].pressed')
  assert.ok(await page.locator('kbd[data-code=Enter].pressed').isVisible())
  await page.waitForFunction(
    (before) => document.querySelector('#player canvas').toDataURL() !== before,
    initial,
  )
  await page.mouse.up()
  await page.waitForSelector('.pressed', { state: 'detached' })
  for (const [code, button] of [
    ['Enter', 'start'],
    ['Space', 'A'],
    ['KeyZ', 'A'],
    ['KeyX', 'B'],
    ['ShiftRight', 'select'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['KeyA', 'left'],
    ['KeyD', 'right'],
  ]) {
    await page.keyboard.down(code)
    await page.waitForSelector('[data-key=' + button + '].pressed')
    assert.ok(await page.locator('kbd[data-code=' + code + '].pressed').isVisible(), code)
    await page.keyboard.up(code)
    await page.waitForSelector('.pressed', { state: 'detached' })
  }
})

test('Start opens both GB Studio cartridges with full directional controls', async (t) => {
  const page = await openSite(t, 1024, 768)
  for (const [slug, name] of [
    ['starling-patrol', 'Starling Patrol'],
    ['clover-cup', 'Clover Cup'],
  ]) {
    await page.locator('.again').getByRole('button', { name }).click()
    await page.waitForSelector('[data-world=' + slug + ']')
    await page.locator('.device').click()
    await page.waitForSelector('#player[data-state=playing] img')
    const initial = await page.locator('#player canvas').evaluate((el) => el.toDataURL())
    await page.locator('[data-key=start]').click()
    await page.waitForFunction(
      (before) => document.querySelector('#player canvas').toDataURL() !== before,
      initial,
    )
    for (const [code, button] of [
      ['KeyW', 'up'],
      ['KeyS', 'down'],
      ['ArrowUp', 'up'],
      ['ArrowDown', 'down'],
    ]) {
      await page.keyboard.down(code)
      await page.waitForSelector('[data-key=' + button + '].pressed')
      assert.ok(await page.locator('kbd[data-code=' + code + '].pressed').isVisible())
      await page.keyboard.up(code)
    }
    await page.keyboard.press('Escape')
  }
})

test('Phone browsing selects a cartridge without launching and supports two-thumb play', async (t) => {
  if (browser.browserType() !== chromium) return t.skip('Multi-touch injection uses Chromium CDP')
  const page = await openSite(t, 390, 844, { dpr: 2, touch: true })
  await hold(page)
  await page.locator('.nav [data-link=games]').tap()
  await page.locator('.game').getByRole('button', { name: 'Starling Patrol' }).tap()
  await page.waitForSelector('[data-world=starling-patrol]')
  assert.ok(await page.locator('#player').isHidden())
  await page.locator('.shelf .launch').tap()
  await page.waitForSelector('#player[data-state=playing] .face img')
  assert.ok(await page.getByText('Tap the device buttons').isVisible())
  assert.equal(await page.locator('#move-label').textContent(), 'Fly')
  const client = await page.context().newCDPSession(page)
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pad = await page.locator('.dpad').boundingBox()
  const button = await page.locator('[data-key=A]').boundingBox()
  const finger = { id: 1, x: pad.x + pad.width * 0.2, y: pad.y + pad.height * 0.2 }
  const fire = { id: 2, x: button.x + button.width / 2, y: button.y + button.height / 2 }
  await touch('touchStart', finger)
  await touch('touchStart', finger, fire)
  const held = async (keys) =>
    page.waitForFunction(
      (expected) =>
        Array.from(document.querySelectorAll('.controls .pressed'), (el) => el.dataset.key)
          .sort()
          .join() === expected,
      keys.sort().join(),
    )
  await held(['up', 'left', 'A'])
  await touch('touchMove', { ...finger, x: pad.x + pad.width * 0.8, y: pad.y + pad.height * 0.8 }, fire)
  await held(['down', 'right', 'A'])
  await touch('touchEnd', fire)
  await held(['down', 'right'])
  await touch('touchEnd', finger)
  await held([])
  await page.locator('#player .close').tap()
  await page.locator('.device').tap()
  await page.waitForSelector('#player[data-state=playing]')
  assert.equal(await page.locator('#game-title').textContent(), 'Starling Patrol')
})

test('Cartridge loading can be retried after a failed response', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.route(
    '**/apex-sprint-gp.gbc',
    (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }),
    { times: 1 },
  )
  await page.locator('.device').click()
  await page.waitForSelector('#retry:focus')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#player[data-state=playing]')
  await checkScreen(page)
})

test('Phone browser bar resize preserves the page and the character landing', async (t) => {
  const page = await openSite(t, 390, 844, { dpr: 3, touch: true, reduce: true })
  await page.locator('.nav [data-link=games]').tap()
  await page.locator('.bar.shown [data-link=studio]').tap()
  await page.waitForSelector('.step h2:focus')
  const card = page.locator('.card.idea')
  const before = await card.boundingBox()
  await page.setViewportSize({ width: 390, height: 770 })
  await page.waitForFunction(() => innerHeight === 770)
  await page.waitForFunction(() => {
    const { top, bottom } = document.querySelector('#avatar').getBoundingClientRect()
    return top > 0 && bottom < innerHeight
  })
  const after = await card.boundingBox()
  assert.ok(Math.abs(before.y - after.y) < 2)
})

test('The scene rests during dialogs and reduced motion', async (t) => {
  const page = await openReleased(t, 1280, 800)
  await page.evaluate(() => {
    const pen = document.querySelector('#level').getContext('2d')
    const draw = pen.clearRect.bind(pen)
    window.paints = 0
    pen.clearRect = (...args) => {
      window.paints++
      draw(...args)
    }
  })
  // A sheet that was still being painted may wake the scene once more before it rests.
  async function quiet() {
    return page.evaluate(async () => {
      const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
      for (let i = 0; i < 20; i++) {
        await next()
        await next()
        const start = window.paints
        for (let i = 0; i < 6; i++) await next()
        if (window.paints === start) return true
      }
      return false
    })
  }
  await page.waitForFunction(() => window.paints >= 2)
  await page.locator('.copy .install').click()
  assert.ok(await quiet())
  await page.keyboard.press('Escape')
  await hold(page)
  assert.ok(await quiet())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const count = await page.evaluate(() => window.paints)
  await page.waitForFunction((start) => window.paints > start, count)
})

test('The handheld lifts off the page, lands in the player and returns', async (t) => {
  const launch = async (page) => {
    await page.locator('.device').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    return page.evaluate(() => {
      const device = document.querySelector('.device')
      const home = device.getBoundingClientRect()
      device.click()
      const flights = document.querySelector('.handheld').getAnimations()
      for (const flight of flights) flight.pause()
      const face = document.querySelector('#player .face').getBoundingClientRect()
      for (const flight of flights) flight.finish()
      return {
        flights: flights.length,
        gap: Math.hypot(face.x - home.x, face.y - home.y, face.width - home.width),
        hidden: device.style.opacity,
      }
    })
  }
  const page = await openSite(t, 1280, 800)
  const opened = await launch(page)
  assert.equal(opened.flights, 1)
  assert.ok(opened.gap < 1, JSON.stringify(opened))
  assert.equal(opened.hidden, '0')
  await page.waitForSelector('#player[data-state=playing]')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => {
    const device = document.querySelector('.device')
    return device.style.opacity === '' && device.getAnimations().length === 0
  })
  const still = await launch(await openSite(t, 1280, 800, { reduce: true }))
  assert.equal(still.flights, 0)
  assert.equal(still.hidden, '')
})

test('Moonlight and Rose color the whole journey', async (t) => {
  const page = await openSite(t, 1280, 800, { reduce: true })
  const scenerySheet = page.locator('.backdrop > div:last-child canvas')
  const layers = (top, selector) =>
    page.evaluate(
      async ([top, selector]) => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        scrollTo(0, top)
        for (let i = 0; i < 3; i++) await frame()
        return [...document.querySelectorAll(selector)].map((layer) => layer.toDataURL())
      },
      [top, selector],
    )
  const scenery = async (sky, i) => {
    const previous = await scenerySheet.elementHandle()
    await page.locator('.pixels').getByRole('button', { name: sky }).click()
    await page.waitForSelector('[data-sky="' + i + '"]')
    // The sky changes before its offscreen scenery has necessarily finished painting.
    await page.waitForFunction((sheet) => !sheet.isConnected, previous)
    return [...(await layers(0, '.back')), ...(await layers(2400, '#sky, #level, .backdrop canvas'))]
  }
  const moonlight = await scenery('Moonlight', 1)
  const rose = await scenery('Rose', 2)
  const sunset = await scenery('Sunset', 0)
  assert.equal(sunset.length, 5)
  for (const i of sunset.keys())
    assert.equal(new Set([sunset[i], moonlight[i], rose[i]]).size, 3, 'Layer ' + i)
  assert.deepEqual(await scenery('Moonlight', 1), moonlight)
})

test('A new sky fades in without blocking the page, and swaps at once with reduced motion', async (t) => {
  const page = await openReleased(t, 1280, 800)
  const fading = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .some((animation) => animation.effect.pseudoElement?.startsWith('::view-transition')),
    )
  if (await page.evaluate(() => 'startViewTransition' in document)) {
    await page.locator('.pixels').getByRole('button', { name: 'Rose' }).click()
    await page.waitForFunction(() => document.querySelector('main').dataset.sky === '2')
    assert.ok(await fading())
  }
  await page.locator('.pixels').getByRole('button', { name: 'Moonlight' }).click()
  await page.locator('.copy .install').click()
  assert.ok(await page.locator('#install').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('main').dataset.sky === '1')
  await hold(page)
  await page.waitForFunction(() => document.getAnimations().length === 0)
  await page.locator('.pixels').getByRole('button', { name: 'Sunset' }).click()
  await page.waitForFunction(() => document.querySelector('main').dataset.sky === '0')
  assert.equal(await fading(), false)
})

test('Distant hills trail the page, and stay put with reduced motion', async (t) => {
  const page = await openSite(t, 1280, 800, { controlTime: true })
  const shore = (top) =>
    page.evaluate((top) => {
      scrollTo(0, top)
      window.advance()
      const pen = document.querySelector('#sky').getContext('2d')
      const ground = Math.round((5597.5 - 800) / 2.5)
      return [ground - 46, ground + 2].map((row) => pen.getImageData(0, row, 280, 20).data.join())
    }, top)
  const [level, soil] = await shore(5010)
  const [passed, sameSoil] = await shore(4500)
  assert.notEqual(passed, level)
  assert.equal(sameSoil, soil)
  await hold(page)
  assert.equal((await shore(4500))[0], level)
})

for (const [width, height, dpr] of [
  [1280, 800, 1],
  [390, 844, 3],
]) {
  test('Coins and ledges leave headings and controls clear at ' + width, async (t) => {
    const page = await openSite(t, width, height, { dpr })
    const layout = measure(width, height, dpr)
    const boxes = await page.evaluate((zoom) => {
      const article = document.querySelector('article').getBoundingClientRect()
      const text = document.createRange()
      return [...document.querySelectorAll('article :is(h1, h2, .signs i, .cart, .row > *, .needs)')]
        .filter((element) => element.checkVisibility())
        .flatMap((element) => {
          text.selectNodeContents(element)
          const heading = element.matches('h1, h2')
          const rects = heading ? [...text.getClientRects()] : [element.getBoundingClientRect()]
          return rects.map((rect) => ({
            name: element.textContent.trim() || element.ariaLabel || element.className,
            left: (rect.left - article.left) / zoom,
            right: (rect.right - article.left) / zoom,
            top: (rect.top - article.top) / zoom,
            bottom: (rect.bottom - article.top) / zoom,
          }))
        })
    }, layout.zoom)
    const { start, end } = plan(layout.phone)
    const { platforms, coins } = makeRoute(layout, [...start, ...stops(layout.phone), ...end])
    const coin = layout.phone ? 9 : 15
    const art = [
      ...platforms.map(({ x, y, pw }) => [x - pw / 2, x + pw / 2, y, y + 11 * layout.unit]),
      ...coins.map(({ x, y }) => [x - coin, x + coin, y - coin * 1.4, y + coin * 1.4]),
    ]
    assert.ok(boxes.length > 10)
    for (const [left, right, top, bottom] of art) {
      const hit = boxes.find(
        (box) => left < box.right && right > box.left && top < box.bottom && bottom > box.top,
      )
      assert.equal(hit?.name, undefined, 'Art at ' + [left, top].map(Math.round))
    }
  })
}

const levelPixel = (page, x, y) =>
  page.evaluate(
    ([x, y]) => {
      const level = document.querySelector('#level')
      const top = parseFloat(level.style.top)
      return [
        ...level.getContext('2d').getImageData(Math.floor(x / 2.5), Math.floor((y - top) / 2.5), 1, 1)
          .data,
      ]
    },
    [x, y],
  )

test('The lighthouse stays dark until she arrives', async (t) => {
  const page = await openSite(t, 1280, 800, { controlTime: true })
  const lantern = [1037, 5395]
  await page.evaluate(() => {
    window.advance()
    scrollTo(0, document.documentElement.scrollHeight)
    window.advance()
  })
  assert.deepEqual(await levelPixel(page, ...lantern), [0, 0, 0, 0])
  await page.evaluate(() => {
    for (let i = 0; i < 800; i++) window.advance()
  })
  const [red, green, blue, alpha] = await levelPixel(page, ...lantern)
  assert.ok(red > 240 && green > 220 && blue > 160 && alpha === 255)
})

test('Clicks ripple the lake', async (t) => {
  const page = await openSite(t, 1280, 800, { controlTime: true })
  const painted = () =>
    page.evaluate(() => {
      const { data } = document.querySelector('#level').getContext('2d').getImageData(352, 292, 48, 32)
      return data.reduce((sum, value) => sum + value, 0)
    })
  await page.evaluate(() => window.advance())
  const calm = await painted()
  await page.mouse.click(940, 700)
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) window.advance()
  })
  assert.ok((await painted()) > calm + 10000)
})

test('Scenery sound is optional and rests while a game is open', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.evaluate(() => {
    const Native = window.AudioContext
    window.contexts = []
    window.AudioContext = class extends Native {
      constructor(options) {
        super(options)
        window.contexts.push(this)
      }
      resume() {
        this.asked = 'running'
        return super.resume()
      }
      suspend() {
        this.asked = 'suspended'
        return super.suspend()
      }
    }
  })
  // Firefox never starts a context on a machine without a sound device.
  const key = browser.browserType().name() === 'firefox' ? 'asked' : 'state'
  const states = () => page.evaluate((key) => window.contexts.map((context) => context[key]), key)
  const settles = (state) =>
    page.waitForFunction(([key, state]) => window.contexts[0]?.[key] === state, [key, state])
  const toggle = page.getByRole('button', { name: 'Scenery sound' })
  assert.deepEqual(await states(), [])
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  await settles('running')
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  assert.ok(await toggle.isVisible())
  await page.locator('.device').click()
  await settles('suspended')
  await page.keyboard.press('Escape')
  await settles('running')
  await toggle.click()
  await settles('suspended')
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  assert.equal((await states()).length, 1)
})

test('The production page exposes crawlable metadata and full-size share art', async (t) => {
  const page = await openSite(t, 1280, 800)
  const home = 'https://hermretro.com/'
  assert.match(await page.title(), /HermRetro.*Game Boy/)
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), home)
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), home)
  const image = COMING_SOON ? 'hermretro-coming-soon.png' : 'hermretro.png'
  for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]'])
    assert.equal(await page.locator(tag).getAttribute('content'), home + image)
  const sizes = await page.evaluate(async (image) => {
    const files = [
      '/' + image,
      document.querySelector('link[rel=icon]').href,
      document.querySelector('link[rel=apple-touch-icon]').href,
    ]
    return Promise.all(
      files.map(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }),
    )
  }, image)
  assert.deepEqual(sizes, [
    [1200, 630],
    [48, 48],
    [180, 180],
  ])
  const robots = await readFile(new URL('../dist/robots.txt', import.meta.url), 'utf8')
  const sitemap = await readFile(new URL('../dist/sitemap.xml', import.meta.url), 'utf8')
  assert.ok(robots.includes('Sitemap: ' + home + 'sitemap.xml'))
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'))
  assert.doesNotMatch(sitemap, /\/(404\.html|world\/)/)
  assert.equal(await page.locator('a[href*="404.html"], a[href*="/world/"]').count(), 0)
})

/** The number, the words and the way home are all in view. */
async function checkPlainPage(page) {
  // Asked from outside, because the page itself may not run scripts.
  const opacity = () =>
    page
      .locator('#fallback')
      .evaluate((el) => (el.checkVisibility() ? getComputedStyle(el).opacity : ''))
  const deadline = Date.now() + 15000
  while ((await opacity()) !== '1') {
    assert.ok(Date.now() < deadline, 'The plain page never appeared')
    await page.waitForTimeout(50)
  }
  assert.ok(await page.locator('#scene').isHidden())
  for (const part of [
    page.getByRole('heading', { name: /404\s*Page not found/i }),
    page.getByRole('link', { name: 'Back to HermRetro' }),
  ]) {
    assert.ok(await part.isVisible())
    const box = await part.boundingBox()
    const { width, height } = page.viewportSize()
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height)
  }
}

for (const [name, directory] of Object.entries({ game, postcard })) {
  test('Without scripts the ' + name + ' shows its landscape at once and leads home', async (t) => {
    const page = await openSite(t, 320, 568, { directory, scripts: false, path: '404.html' })
    assert.equal(
      await page.locator('#fallback').evaluate((el) => getComputedStyle(el).animationName),
      'none',
    )
    await checkPlainPage(page)
    assert.ok(await page.locator('#fallback img').evaluate((img) => img.naturalWidth > 0))
    await page.getByRole('link', { name: 'Back to HermRetro' }).click()
    await page.waitForURL('https://site.test/')
  })
}

test('The postcard animates until reduced motion is requested and leads home by keyboard', async (t) => {
  const page = await openSite(t, 1280, 800, { directory: postcard, path: '404.html', controlTime: true })
  await checkPlainPage(page)
  assert.equal(await page.locator('#scene, #map, [data-key]').count(), 0)
  const artwork = page.locator('#fallback canvas').first()
  assert.ok(await artwork.isVisible())
  const frame = () => artwork.evaluate((canvas) => canvas.toDataURL())
  const start = await frame()
  await page.evaluate(() => window.advance(750))
  assert.notEqual(await frame(), start)
  await hold(page)
  const still = await frame()
  await page.evaluate(() => window.advance(1250))
  assert.equal(await frame(), still)
  await page.getByRole('link', { name: 'Back to HermRetro' }).press('Enter')
  await page.waitForURL('https://site.test/')
})

for (const [width, height, dpr] of [
  [1280, 800, 1],
  [390, 844, 3],
]) {
  test('The seated portrait keeps every original pixel at ' + width, async (t) => {
    const page = await openSite(t, width, height, {
      directory: postcard,
      path: '404.html',
      dpr,
      controlTime: true,
    })
    const girl = page.locator('#girl')
    assert.ok(await girl.isVisible())
    const box = await girl.boundingBox()
    const { scale, mismatch } = await girl.evaluate((layer, rows) => {
      const scale = layer.width / 54
      const { data } = layer.getContext('2d').getImageData(0, 2 * scale, 48 * scale, 44 * scale)
      const ink = { K: '0,0,0,255', W: '255,255,255,255', '.': '0,0,0,0' }
      // She faces the fire. Only the idle mouth is drawn over the portrait.
      for (let y = 0; y < 44 * scale; y++) {
        for (let x = 0; x < 48 * scale; x++) {
          const i = 47 - Math.floor(x / scale),
            j = Math.floor(y / scale)
          const pixel = (y * 48 * scale + x) * 4
          const mouth = (i === 16 || i === 17) && (j === 32 || j === 33)
          if (data.subarray(pixel, pixel + 4).join() !== ink[mouth ? 'K' : rows[j][i]])
            return { scale, mismatch: [i, j] }
        }
      }
      return { scale, mismatch: null }
    }, portrait)
    assert.equal(mismatch, null)
    assert.ok(Number.isInteger(scale) && scale > 0)
    assert.equal(Math.round(box.width * dpr), 54 * scale)
    assert.equal(Math.round(box.height * dpr), 74 * scale)
  })
}

test('The 404 gives way to the plain page when the game itself cannot be loaded', async (t) => {
  const page = await openSite(t, 390, 844, { directory: game, broken: true })
  // The opening arrives, but none of the game behind it.
  await page.route(/\/world-404\/chunk-.*\.js$/, (r) => r.abort())
  await page.goto('https://site.test/404.html')
  await checkPlainPage(page)
  await page.getByRole('link', { name: 'Back to HermRetro' }).click()
  await page.waitForURL('https://site.test/')
})

test('The 404 and installation guide work without the application bundle', async (t) => {
  const page = await openReleased(t, 320, 568)
  await page.route('**/*.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto('https://site.test/404.html')
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex')
  // The plain page gives the script a moment, then appears by itself.
  const wait = await page
    .locator('#fallback')
    .evaluate((el) =>
      Math.max(0, ...el.getAnimations().map((a) => a.effect.getComputedTiming().endTime)),
    )
  assert.ok(wait <= 2000, 'The plain page appears after ' + wait + ' ms')
  await checkPlainPage(page)
  await Promise.all([
    page.waitForURL('https://site.test/', { waitUntil: 'domcontentloaded' }),
    page.getByRole('link', { name: 'Back to HermRetro' }).click(),
  ])
  await page.locator('h1').waitFor({ state: 'visible' })
  const guide = page.locator('.copy .install')
  assert.equal(await guide.getAttribute('href'), 'https://github.com/HermRetro/hermretro#install')
  assert.ok(
    await guide.evaluate((el) => {
      const box = el.getBoundingClientRect()
      return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight
    }),
  )
  assert.equal(await page.getByRole('button').count(), 0)
})

test('Keyboard navigation follows the destination and phone cartridges keep their names', async (t) => {
  const page = await openReleased(t, 390, 844, { reduce: true })
  const focused = (selector) =>
    page.waitForFunction((s) => document.querySelector(s) === document.activeElement, selector)
  await page.locator('.copy .install').press('Enter')
  await page.locator('#show-guide').press('Enter')
  await focused('#guide-title')
  await page.keyboard.press('Escape')
  await focused('#show-guide')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#install', { state: 'hidden' })
  await focused('.copy .install')
  await page.locator('.nav [data-link=games]').press('Enter')
  await page.locator('.bar.shown [data-link=studio]').press('Enter')
  await focused('.step h2')
  const link = page.locator('.bar [data-link=games]')
  await link.waitFor()
  await link.press('Enter')
  await focused('.shelf h2')
  assert.deepEqual(await page.locator('.game strong').allTextContents(), [
    'Apex Sprint GP',
    'Starling Patrol',
    'Clover Cup',
  ])
  await page.keyboard.press('Tab')
  await focused('.game button')
  await page.keyboard.press('Tab')
  await focused('.game:nth-child(2) button')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-world=starling-patrol]')
  await focused('.game:nth-child(2) button')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await focused('.shelf .launch')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#player[data-state=playing]')
  assert.equal(await page.locator('#game-title').textContent(), 'Starling Patrol')
  await page.keyboard.press('Escape')
  await focused('.shelf .launch')
  assert.equal(await page.locator('.device').getAttribute('aria-label'), 'Play game – Starling Patrol')
  await page.locator('.top').press('Enter')
  await focused('.nav')
  await page.locator('.pixels').getByRole('button', { name: 'Moonlight' }).press('Enter')
  assert.equal(await page.locator('.pixels [aria-pressed=true]').getAttribute('aria-label'), 'Moonlight')
})

test('Alternate finishes load on demand and a damaged image leaves the working finish in place', async (t) => {
  const page = await openSite(t, 390, 844)
  const early = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))
  assert.ok(!early.some((url) => /nous-(blue|black)|clear-blue/.test(url)))
  await page.route('**/nous-blue*.webp', (r) =>
    r.fulfill({ contentType: 'image/webp', body: 'invalid' }),
  )
  await page.locator('.device').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.device img').naturalWidth > 0)
  await page.getByRole('button', { name: 'Nous Blue' }).click()
  await page.waitForSelector('.skin:disabled')
  assert.match(await page.locator('.device img').first().getAttribute('src'), /white/)
  assert.equal(await page.locator('.skin[aria-pressed=true]').getAttribute('aria-label'), 'White')
  await page.getByRole('button', { name: 'Nous Black' }).click()
  await page.waitForSelector('.skin[aria-label="Nous Black"][aria-pressed=true]')
  assert.match(await page.locator('.device img').first().getAttribute('src'), /nous-black/)
})

test('Missing device and cartridge art leave the game and other finishes usable', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.route(/\/(white-.*\.webp|cartridge-.*\.png)$/, (r) =>
    r.fulfill({ contentType: 'image/png', body: 'damaged' }),
  )
  await page.reload()
  await hold(page)
  await page.waitForSelector('.game .cart > .missing', { state: 'attached' })
  await page.locator('.device').scrollIntoViewIfNeeded()
  await page.waitForSelector('.device img.missing', { state: 'attached' })
  assert.ok(await page.locator('.device > img+img').isVisible())
  await page.locator('.device').click()
  await page.waitForSelector('#player[data-state=playing]')
  await checkScreen(page)
  assert.ok((await page.locator('#player img').count()) === 0)
  await page.locator('[data-key=right]').click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Clear Blue' }).click()
  await page.waitForSelector('.device img:first-child:not(.missing)')
  assert.match(await page.locator('.device img').first().getAttribute('src'), /clear-blue/)
})

test('World 4-04 keeps progress through map, focus and viewport changes until Start over', async (t) => {
  const page = await openSite(t, 1280, 800, { directory: game, controlTime: true })
  await page.goto('https://site.test/404.html')
  await enterWorld(page)
  const scene = page.locator('#scene')
  const steps = (n) =>
    page.evaluate(async (n) => {
      for (let i = 0; i < n; i++) await window.advance()
    }, n)
  await steps(1)
  const ground = (await page.locator('#avatar').boundingBox()).y
  await page.keyboard.down('a')
  await page.keyboard.down('Space')
  await steps(7)
  assert.ok((await page.locator('#avatar').boundingBox()).y < ground - 60)
  await page.keyboard.up('Space')
  // Keep heading west until the second campfire is lit.
  await page.evaluate(async () => {
    for (let i = 0; i < 20; i++) await window.advance(250)
  })
  await page.keyboard.up('a')
  assert.equal(await scene.getAttribute('data-region'), 'Whispering Pines')
  await page.keyboard.press('m')
  assert.equal(await scene.getAttribute('data-phase'), 'map')
  assert.match(await page.locator('#stats').textContent(), /2\/14 fires/)
  const position = await page.locator('#avatar').boundingBox()
  assert.equal(await page.locator('#time').count(), 0)
  await steps(20)
  assert.deepEqual(await page.locator('#avatar').boundingBox(), position)
  await page.keyboard.press('Escape')
  assert.equal(await scene.getAttribute('data-phase'), 'playing')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await scene.getAttribute('data-phase'), 'paused')
  await steps(20)
  assert.deepEqual(await page.locator('#avatar').boundingBox(), position)
  await page.locator('#resume').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#map').click()
  assert.match(await page.locator('#stats').textContent(), /2\/14 fires/)
  await page.locator('#again').click()
  assert.equal(await scene.getAttribute('data-phase'), 'confirm')
  await page.locator('#again').click()
  assert.equal(await scene.getAttribute('data-region'), 'Sunset Lake')
  await page.locator('#map').click()
  assert.match(await page.locator('#stats').textContent(), /1\/14 fires/)
})

test('World 4-04 returns to Sunset Lake with only campfire discoveries on reload and Back', async (t) => {
  const page = await openSite(t, 390, 844, { directory: game, controlTime: true })
  await checkCampfires(page, 'https://site.test', '/404.html')
})

test('World 4-04 can run and jump with two independent touches', async (t) => {
  if (browser.browserType() !== chromium) return t.skip('Multi-touch injection uses Chromium CDP')
  const page = await openSite(t, 390, 844, { directory: game, dpr: 2, controlTime: true, touch: true })
  await page.goto('https://site.test/404.html')
  await enterWorld(page)
  const client = await page.context().newCDPSession(page)
  const point = async (key, id) => {
    const box = await page.locator('[data-key=' + key + ']').boundingBox()
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const right = await point('right', 1)
  const jump = await point('jump', 2)
  const steps = (n) =>
    page.evaluate(async (n) => {
      for (let i = 0; i < n; i++) await window.advance()
    }, n)
  await steps(1)
  const ground = await page.locator('#avatar').boundingBox()
  await touch('touchStart', right)
  await touch('touchStart', right, jump)
  await steps(7)
  const air = await page.locator('#avatar').boundingBox()
  assert.ok(air.x > ground.x + 40 && air.y < ground.y - 60, JSON.stringify({ ground, air }))
  await steps(11)
  await touch('touchEnd', jump)
  assert.equal(await page.locator('.down').getAttribute('data-key'), 'right')
  await touch('touchEnd', right)
  await steps(6)
  assert.equal(await page.locator('.down').count(), 0)
  const landed = await page.locator('#avatar').boundingBox()
  assert.ok(landed.x > ground.x)
  await page.keyboard.press('r')
  assert.equal((await page.locator('#avatar').boundingBox()).x, ground.x)
  assert.equal(await page.locator('#scene.playing').count(), 1)
})
