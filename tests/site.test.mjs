import { controlClock, checkArrival, checkScreen, checkTouchPlay, checkCampfires } from './journeys.mjs'
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright-core'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { releaseHeaders } from '../tools/headers.mjs'
import { boot } from '../games/harness.mjs'
import { measure } from '../src/layout.ts'
import { makeRoute } from '../src/route.js'

const { common } = releaseHeaders('dist')
let browser
before(async () => {
  const engine = process.env.BROWSER ?? 'chromium'
  const type = { chrome: chromium, chromium, firefox, webkit }[engine]
  browser = await type.launch({ executablePath: process.env[engine.toUpperCase() + '_PATH'] })
})
after(async () => {
  await browser?.close()
})

async function openSite(t, width, height, dpr = 1, controlTime = false, touch = false, userAgent) {
  const page = await browser.newPage({
    viewport: { width, height },
    userAgent,
    deviceScaleFactor: dpr,
    hasTouch: touch,
    isMobile: touch && browser.browserType() !== firefox,
  })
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
      await route.fulfill({ path: asset, headers: common })
    } catch {
      errors.push(file)
      await route.abort()
    }
  })
  page.setDefaultTimeout(3500)
  if (controlTime) await controlClock(page)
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
  [568, 320, 2],
  [2560, 1080, 1],
  [768, 1024, 2],
  [3840, 2160, 1],
  [3440, 1440, 1],
  [5120, 1440, 1],
  [1080, 1920, 1],
]) {
  test('Layout ' + width + '×' + height, async (t) => {
    const page = await openSite(t, width, height, dpr)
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
for (const width of [1280, 390]) {
  test('Shelf is display-only and the Chromatic selector wraps at ' + width, async (t) => {
    const page = await openSite(t, width, 800)
    await page.locator('.picks').scrollIntoViewIfNeeded()
    for (const game of await page.locator('.game').all()) {
      const box = await game.boundingBox()
      assert.equal(await game.evaluate((el) => getComputedStyle(el).pointerEvents), 'none')
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      assert.ok(await page.locator('#player').isHidden())
      assert.equal(await page.locator('.tray').getAttribute('data-rom'), 'apex-sprint-gp')
    }
    const screen = page.locator('.device > img+img')
    const apex = await screen.getAttribute('src')
    await page.getByRole('button', { name: 'Previous cartridge' }).click()
    assert.notEqual(await screen.getAttribute('src'), apex)
    assert.equal(await page.locator('.label b').textContent(), 'Clover Cup')
    await page.getByRole('button', { name: 'Next cartridge' }).click()
    assert.equal(await screen.getAttribute('src'), apex)
    const [tray, button] = await Promise.all(
      ['.tray', '.slot .launch'].map((s) => page.locator(s).boundingBox()),
    )
    assert.ok(
      Math.abs(tray.x + tray.width / 2 - button.x - button.width / 2) < 1 &&
        button.y > tray.y + tray.height,
    )
  })
}
test('Phone playtest respects reduced motion and leaves the selected cartridge in place', async (t) => {
  const page = await openSite(t, 390, 844)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Next cartridge' }).click()
  await page.locator('.steps button').last().click()
  await page.waitForSelector('.racing .clip:not([aria-busy]) video')
  assert.ok(await page.locator('.clip video').evaluate((v) => v.paused && v.currentTime === 40))
  assert.equal(await page.locator('.racing button:visible').count(), 0)
  await page.locator('.clip').click()
  assert.ok(await page.locator('#player').isHidden())
  assert.equal(await page.locator('.tray').getAttribute('data-rom'), 'starling-patrol')
})
test('Studio, cartridge selection and playable demos', async (t) => {
  const page = await openSite(t, 1280, 800)
  assert.equal(await page.locator('.chapters button').nth(1).textContent(), 'Guided')
  assert.match(await page.locator('.steps button').first().textContent(), /Guided/)
  assert.equal(await page.locator('#phase').textContent(), 'Guided')
  await page.locator('#next').click()
  assert.equal(await page.locator('#prompt').textContent(), 'How long is a race?')
  await page.locator('#decide').click()
  assert.equal(await page.locator('.review .chosen').count(), 1)
  await page.locator('#approve').click()
  await page.locator('.styles button').last().click()
  assert.equal(
    await page
      .locator('.styles [aria-pressed=true]')
      .textContent()
      .then((s) => s.trim()),
    'Photo Finish',
  )
  assert.equal(await page.locator('.shelf button').count(), 0)
  await page.locator('#build').click()
  await page.waitForFunction(() => document.querySelector('.clip video').currentTime > 31.1)
  await page.locator('#pause').click()
  assert.ok(await page.locator('.clip video').evaluate((v) => v.paused))
  await page.locator('#pause').click()
  await page.waitForSelector('.build-result', { timeout: 10000 })
  const selected = await page.locator('.styles [aria-pressed=true] img').evaluate((img) => img.src)
  assert.equal(await page.locator('.build-result .cart img+img').getAttribute('src'), selected)
  assert.equal(await page.locator('.tray img+img').getAttribute('src'), selected)
  assert.equal(await page.locator('.build-result a').getAttribute('href'), '/roms/apex-sprint-gp.gbc')
  assert.notEqual(
    await page
      .locator('.game img+img')
      .first()
      .evaluate((img) => img.src),
    selected,
  )
  await page.locator('#test-rom').click()
  await page.waitForFunction(() => document.querySelector('.clip video').currentTime > 40.1)
  assert.equal(await page.locator('.racing button:visible').count(), 0)
  assert.ok(
    await page
      .locator('.steps button')
      .last()
      .evaluate((el) => el === document.activeElement),
  )
  await page.locator('.clip video').evaluate((v) => (v.currentTime = v.duration - 0.3))
  await page.waitForFunction(() => {
    const video = document.querySelector('.clip video')
    return !video.paused && !video.seeking && video.currentTime > 40.1 && video.currentTime < 42
  })
  await page.locator('.clip').click()
  assert.ok(await page.locator('#player').isHidden())
  for (let i = 0; i < 3; i++) {
    if (i) await page.getByRole('button', { name: 'Next cartridge' }).click()
    await page.locator('.slot .launch').click()
    const title = await page.locator('.game strong').nth(i).textContent()
    await page.waitForSelector('#player[data-state=playing]')
    await checkScreen(page)
    assert.equal(
      await page.locator('#download').getAttribute('href'),
      '/roms/' + (await page.locator('.game').nth(i).getAttribute('data-rom')) + '.gbc',
    )
    assert.equal((await page.locator('#game-title').textContent()).trim(), title)
    await page.keyboard.press('Escape')
  }
  await page.locator('.skin').last().click()
  await page.waitForSelector('.skin:last-child[aria-pressed="true"]')
  assert.match(await page.locator('.device img').first().getAttribute('src'), /clear-blue/)
  await page.locator('.slot .launch').click()
  await page.waitForSelector('#player[data-state=playing] img[src*="clear-blue"]')
  await checkScreen(page)
})
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test('Scroll, catch up and dance once at ' + width, async (t) => {
    const page = await openSite(t, width, height, 1, true)
    await checkArrival(page)
  })
}

test('Scrolling past the Chromatic lands her on the middle ledge', async (t) => {
  const page = await openSite(t, 1000, 546, 2, true)
  const bounds = await page.evaluate(() => {
    window.advance()
    // The top of the device is just 30 CSS pixels from the top of the viewport.
    scrollTo(0, 2294)
    for (let i = 0; i < 120; i++) window.advance()
    return document.querySelector('#avatar').getBoundingClientRect().toJSON()
  })
  assert.ok(bounds.top > 0 && bounds.bottom < 546)
  assert.ok(Math.abs(bounds.bottom - (10 * bounds.height) / 104 - 296) < 2)
})

for (const [platform, manual] of [
  ['X11; Linux x86_64', true],
  ['X11; Linux aarch64', true],
  ['Macintosh; Intel Mac OS X 10_15_7', false],
  ['Windows NT 10.0; Win64; x64', false],
  ['Linux; Android 14', false],
  ['X11; CrOS x86_64', false],
]) {
  test('Install options on ' + platform, async (t) => {
    const page = await openSite(t, 1280, 800, 1, false, false, 'Mozilla/5.0 (' + platform + ')')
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
  const page = await openSite(t, 320, 568)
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
  const page = await openSite(t, 390, 844, 2, false, true)
  await checkTouchPlay(page)
})

test('Portrait tablets keep the guide below the handheld and in view', async (t) => {
  const page = await openSite(t, 768, 1024)
  await page.locator('.slot .launch').click()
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
  await page.locator('.slot .launch').click()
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
  for (const slug of ['starling-patrol', 'clover-cup']) {
    await page.getByRole('button', { name: 'Next cartridge' }).click()
    assert.equal(await page.locator('.tray').getAttribute('data-rom'), slug)
    await page.locator('.slot .launch').click()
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
  const page = await openSite(t, 390, 844, 2, false, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('[data-link=games]').tap()
  await page.getByRole('button', { name: 'Next cartridge' }).tap()
  assert.equal(await page.locator('.label b').textContent(), 'Starling Patrol')
  assert.ok(await page.locator('#player').isHidden())
  await page.locator('.slot .launch').tap()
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

test('Phone browser bar resize preserves the studio and the character landing', async (t) => {
  const page = await openSite(t, 390, 844, 3, false, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.copy .watch').tap()
  await page.waitForFunction(() => scrollY > 0)
  const studio = page.locator('#E .window')
  const before = await studio.boundingBox()
  await page.setViewportSize({ width: 390, height: 770 })
  await page.waitForFunction(() => innerHeight === 770)
  await page.waitForFunction(() => {
    const rect = document.querySelector('#avatar').getBoundingClientRect()
    const feet = rect.bottom - (rect.height * 10) / 104
    return Math.abs(feet - document.querySelector('#E .window').getBoundingClientRect().top) < 2
  })
  const after = await studio.boundingBox()
  assert.ok(Math.abs(before.y - after.y) < 2)
  await page.locator('.chapters button').nth(2).tap()
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - 23) < 0.1
  })
  assert.equal(await page.locator('video').evaluate((v) => v.videoWidth), 512)
  await page.locator('.zoom').tap()
  await page.waitForSelector('#tour.expanded')
  await page.locator('#expand').tap()
  await page.waitForSelector('#tour:not(.expanded)')
  // Firefox can restore the portrait viewport after the fullscreenchange event.
  // Wait for that restore before issuing the separate landscape rotation.
  await page.waitForFunction(() => innerWidth === 390 && innerHeight === 770)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return (
      v.videoWidth === 1432 &&
      v.readyState >= 2 &&
      !v.seeking &&
      v.paused &&
      Math.abs(v.currentTime - 23) < 0.1
    )
  })
})

test('The scene rests during dialogs and reduced motion', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.evaluate(() => {
    const pen = document.querySelector('#level').getContext('2d')
    const draw = pen.clearRect.bind(pen)
    window.paints = 0
    pen.clearRect = (...args) => {
      window.paints++
      draw(...args)
    }
  })
  async function quiet() {
    return page.evaluate(async () => {
      const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
      await next()
      await next()
      const start = window.paints
      for (let i = 0; i < 6; i++) await next()
      return window.paints === start
    })
  }
  await page.waitForFunction(() => window.paints >= 2)
  await page.locator('.copy .install').click()
  assert.ok(await quiet())
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  assert.ok(await quiet())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const count = await page.evaluate(() => window.paints)
  await page.waitForFunction((start) => window.paints > start, count)
})

test('Studio only plays in view, preserves pause, and replays', async (t) => {
  const page = await openSite(t, 1280, 800)
  const video = page.locator('#tour video')
  assert.equal(await video.getAttribute('src'), null)
  const enter = () => page.locator('#tour').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await enter()
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.12)
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForFunction(() => document.querySelector('video').paused)
  const stopped = await video.evaluate((v) => v.currentTime)
  await enter()
  await page.waitForFunction((time) => document.querySelector('video').currentTime > time + 0.1, stopped)
  await page.locator('#tour-toggle').click()
  await page.waitForFunction(() => document.querySelector('video').paused)
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForFunction(
    () => document.querySelector('#tour').getBoundingClientRect().top > innerHeight,
  )
  await enter()
  assert.equal(await video.evaluate((v) => v.duration), 45)
  assert.equal(await page.locator('#tour-seek').getAttribute('max'), '45')
  for (const [i, time] of [0, 7, 23, 31, 40].entries()) {
    await page.locator('.chapters button').nth(i).click()
    await page.waitForFunction((time) => {
      const v = document.querySelector('video')
      return !v.seeking && v.paused && Math.abs(v.currentTime - time) < 0.1
    }, time)
    assert.equal(await page.locator('#take-over').isVisible(), time === 40)
  }
  await page.locator('#tour-seek').focus()
  await page.keyboard.press('End')
  await page.locator('[aria-label="Replay walkthrough"]').click()
  await page.waitForFunction(() => {
    const v = document.querySelector('video')
    return !v.paused && v.currentTime > 0 && v.currentTime < 2
  })
})

test('Take over keeps the race on screen while the cartridge loads', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const cartridge = Promise.withResolvers()
  await page.route('**/apex-sprint-gp.gbc', async (route) => {
    await cartridge.promise
    await route.fallback()
  })
  await page.locator('.copy .watch').click()
  await page.locator('.chapters button').last().click()
  await page.waitForFunction(() => {
    const video = document.querySelector('video')
    return video.currentTime === 40 && video.readyState >= 2 && !video.seeking
  })
  await page.locator('#take-over').click()
  try {
    await page.waitForSelector('#player[data-state=handoff]')
    await checkScreen(page)
  } finally {
    cartridge.resolve()
  }
  await page.waitForSelector('#player[data-state=playing]')
  await checkScreen(page)
})

// Capture the first rendered frame before the race advances on its own.
async function recordHandoff(page) {
  await page.evaluate(() => {
    const pen = document.querySelector('#player canvas').getContext('2d')
    const draw = pen.putImageData.bind(pen)
    pen.putImageData = (image, x, y) => {
      window.handoff ??= Array.from(image.data)
      draw(image, x, y)
    }
  })
}

async function checkHandoff(t, page, seconds) {
  await page.waitForSelector('#player[data-state=playing]')
  const game = await boot('apex-sprint-gp')
  t.after(game.close)
  game.step(7, 'start')
  const end = 75 + Math.round((seconds * 4194304) / 70224)
  game.step(Math.min(end, 255) - 7, 'A')
  if (end > 255) game.step(Math.min(end, 319) - 255, 'A', 'right')
  const expected = game.step(Math.max(0, end - 319), 'A')
  assert.ok(expected.equals(Buffer.from(await page.evaluate(() => window.handoff))))
}

test('Take over the recorded race after the first bend and keep driving', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.copy .watch').click()
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2)
  await page.locator('#tour-seek').focus()
  await page.keyboard.press('End')
  await recordHandoff(page)
  await page.locator('#take-over').click()
  await checkHandoff(t, page, 5)
  const canvas = page.locator('#player canvas')
  const before = await canvas.evaluate((c) => c.toDataURL())
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(
    (original) => document.querySelector('#player canvas').toDataURL() !== original,
    before,
  )
})

test('Take over the opening straight from the expanded phone view without native fullscreen', async (t) => {
  const page = await openSite(t, 390, 844, 2, false, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
  await page.locator('.copy .watch').tap()
  await page.locator('.zoom').tap()
  await page.waitForSelector('#studio-view[open]')
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2)
  assert.equal(await page.locator('#tour video').evaluate((v) => v.duration), 45)
  await page.locator('#tour-seek').fill('41.2')
  await recordHandoff(page)
  await page.locator('#take-over').tap()
  await page.waitForSelector('#player[data-state=playing]')
  assert.ok(await page.locator('#studio-view').isHidden())
  await checkHandoff(t, page, 1.2)
  await page.locator('#player .close').tap()
  await page.waitForSelector('#E #tour')
  assert.equal(await page.locator('#tour video').evaluate((v) => v.paused), true)
})

test('The handheld lifts off the page, lands in the player and returns', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.locator('.device').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const launch = () =>
    page.evaluate(() => {
      const device = document.querySelector('.device')
      const home = device.getBoundingClientRect()
      document.querySelector('.slot .launch').click()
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
  const opened = await launch()
  assert.equal(opened.flights, 1)
  assert.ok(opened.gap < 1, JSON.stringify(opened))
  assert.equal(opened.hidden, '0')
  await page.waitForSelector('#player[data-state=playing]')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => {
    const device = document.querySelector('.device')
    return device.style.opacity === '' && device.getAnimations().length === 0
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await launch()
  assert.equal(still.flights, 0)
  assert.equal(still.hidden, '')
})

test('Moonlight and Rose color the whole journey', async (t) => {
  const page = await openSite(t, 1280, 800)
  const scenery = async (sky) => {
    await page.getByRole('button', { name: sky }).click()
    return page.evaluate(() =>
      [...document.querySelectorAll('.back, #sky, #level')].map((layer) => layer.toDataURL()),
    )
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => scrollTo(0, 1800))
  const sunset = await scenery('Sunset')
  const moonlight = await scenery('Moonlight')
  const rose = await scenery('Rose')
  for (const i of sunset.keys()) assert.equal(new Set([sunset[i], moonlight[i], rose[i]]).size, 3)
  assert.deepEqual(await scenery('Sunset'), sunset)
})

test('A new sky fades in without blocking the page, and swaps at once with reduced motion', async (t) => {
  const page = await openSite(t, 1280, 800)
  const fading = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .some((animation) => animation.effect.pseudoElement?.startsWith('::view-transition')),
    )
  if (await page.evaluate(() => 'startViewTransition' in document)) {
    await page.getByRole('button', { name: 'Rose' }).click()
    await page.waitForFunction(() => document.querySelector('main').dataset.sky === '2')
    assert.ok(await fading())
  }
  await page.getByRole('button', { name: 'Moonlight' }).click()
  await page.locator('.copy .install').click()
  assert.ok(await page.locator('#install').isVisible())
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('main').dataset.sky === '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => document.getAnimations().length === 0)
  await page.getByRole('button', { name: 'Sunset' }).click()
  assert.equal(await page.locator('main').getAttribute('data-sky'), '0')
  assert.equal(await fading(), false)
})

test('Distant hills trail the page, and stay put with reduced motion', async (t) => {
  const page = await openSite(t, 1280, 800, 1, true)
  const grove = (top) =>
    page.evaluate((top) => {
      scrollTo(0, top)
      window.advance()
      const pen = document.querySelector('#sky').getContext('2d')
      const ground = (1640 - 800) / 2.5
      return [ground - 60, ground + 2].map((row) => pen.getImageData(0, row, 512, 20).data.join())
    }, top)
  const [level, soil] = await grove(1240)
  const [passed, sameSoil] = await grove(1640)
  assert.notEqual(passed, level)
  assert.equal(sameSoil, soil)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal((await grove(1640))[0], level)
})

for (const [width, height, dpr] of [
  [1280, 800, 1],
  [390, 844, 3],
]) {
  test('Coins and ledges leave headings and controls clear at ' + width, async (t) => {
    const page = await openSite(t, width, height, dpr)
    const layout = measure(width, height, dpr)
    const boxes = await page.evaluate((zoom) => {
      const article = document.querySelector('article').getBoundingClientRect()
      const text = document.createRange()
      return [
        ...document.querySelectorAll(
          'article :is(h1, h2, .window, .cart, .row > *, .steps button, .skin)',
        ),
      ]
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
    const { platforms, coins } = makeRoute(layout)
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
  const page = await openSite(t, 1280, 800, 1, true)
  const lantern = [1034, 4352]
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

test('Clicks ripple the lake and switch cottage windows, even with reduced motion', async (t) => {
  const page = await openSite(t, 1280, 800, 1, true)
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

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const pane = await page.evaluate(() => {
    scrollTo(0, 2900)
    window.advance()
    const sky = document.querySelector('#sky')
    const { data, width } = sky.getContext('2d').getImageData(0, 0, sky.width, sky.height)
    const lit = (x, y) => {
      const i = 4 * (y * width + x)
      return data[i] === 255 && data[i + 1] === 216 && data[i + 2] === 138
    }
    for (let y = 0; y < sky.height; y++)
      for (let x = 100; x < 400; x++)
        if (lit(x, y) && lit(x + 1, y) && lit(x + 1, y + 1)) return [x * 2.5 + 2, 800 + y * 2.5 + 2]
  })
  await page.evaluate((y) => scrollTo(0, y - 400), pane[1])
  const click = async () => {
    await page.evaluate(() => window.advance())
    await page.mouse.click(pane[0], 400)
    await page.evaluate(() => window.advance())
    return (await levelPixel(page, ...pane))[3]
  }
  const dark = await click()
  assert.ok(dark > 200, 'Alpha ' + dark)
  assert.ok((await click()) < 100)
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
    }
  })
  const states = () => page.evaluate(() => window.contexts.map((context) => context.state))
  const settles = (state) => page.waitForFunction((s) => window.contexts[0]?.state === s, state)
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
  for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]'])
    assert.equal(await page.locator(tag).getAttribute('content'), home + 'hermretro.png')
  const sizes = await page.evaluate(async () => {
    const files = [
      '/hermretro.png',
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
  })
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

test('The 404 and installation guide work without the application bundle', async (t) => {
  const page = await openSite(t, 320, 568)
  await page.route('**/*.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto('https://site.test/404.html')
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex')
  assert.ok(await page.locator('img').evaluate((img) => img.naturalWidth > 0))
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
  const page = await openSite(t, 390, 844)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const focused = (selector) => page.locator(selector).evaluate((el) => el === document.activeElement)
  await page.locator('.copy .install').press('Enter')
  await page.locator('#show-guide').press('Enter')
  assert.ok(await focused('#guide-title'))
  await page.keyboard.press('Escape')
  await page.locator('#show-guide').waitFor()
  assert.ok(await focused('#show-guide'))
  await page.keyboard.press('Escape')
  await page.waitForSelector('#install', { state: 'hidden' })
  assert.ok(await focused('.copy .install'))
  await page.locator('.copy .watch').press('Enter')
  assert.ok(await focused('#E h2'))
  await page.keyboard.press('Tab')
  assert.ok(await focused('#tour-toggle'))
  await page.locator('[data-link=games]').press('Enter')
  assert.ok(await focused('.shelf h2'))
  assert.deepEqual(await page.locator('.game strong').allTextContents(), [
    'Apex Sprint GP',
    'Starling Patrol',
    'Clover Cup',
  ])
  assert.equal(await page.locator('.picks button, .picks [tabindex], .picks a').count(), 0)
  await page.keyboard.press('Tab')
  assert.ok(await focused('[aria-label="Previous cartridge"]'))
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('.label b').textContent(), 'Clover Cup')
  await page.keyboard.press('Enter')
  await page.locator('.slot .launch').press('Enter')
  await page.waitForSelector('#player[data-state=playing]')
  assert.equal(await page.locator('#game-title').textContent(), 'Starling Patrol')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.device').getAttribute('aria-label'), 'Play game – Starling Patrol')
  await page.locator('.top').press('Enter')
  assert.ok(await focused('.nav'))
  await page.getByRole('button', { name: 'Moonlight' }).press('Enter')
  assert.equal(await page.locator('.pixels [aria-pressed=true]').getAttribute('aria-label'), 'Moonlight')
})

test('Alternate finishes load on demand and a damaged image leaves the working finish in place', async (t) => {
  const page = await openSite(t, 390, 844)
  const early = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))
  assert.ok(!early.some((url) => /nous-(blue|black)|clear-blue|\.mp4|idea-phone/.test(url)))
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

test('A damaged walkthrough still offers the cartridge and can be retried', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*.mp4', (r) => r.fulfill({ contentType: 'video/mp4', body: 'damaged' }))
  await page.locator('.copy .watch').click()
  await page.waitForSelector('#tour-toggle[data-icon=retry]')
  await page.getByRole('button', { name: 'Play Apex Sprint GP' }).click()
  await page.waitForSelector('#player[data-state=playing]')
  await checkScreen(page)
  await page.keyboard.press('Escape')
  await page.unroute('**/*.mp4')
  await page.getByRole('button', { name: 'Retry walkthrough' }).click()
  await page.waitForFunction(() => document.querySelector('video').readyState >= 2)
})

test('Missing device and cartridge art leave the game and other finishes usable', async (t) => {
  const page = await openSite(t, 1280, 800)
  await page.route(/\/(white-.*\.webp|cartridge-.*\.png)$/, (r) =>
    r.fulfill({ contentType: 'image/png', body: 'damaged' }),
  )
  await page.reload()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForSelector('.game .cart > .missing', { state: 'attached' })
  await page.locator('.device').scrollIntoViewIfNeeded()
  await page.waitForSelector('.device img.missing', { state: 'attached' })
  assert.ok(await page.locator('.device img+img').isVisible())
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

test('World 4-04 keeps progress through map, focus and viewport changes until New game', async (t) => {
  const page = await openSite(t, 1280, 800, 1, true)
  await page.goto('https://site.test/404.html')
  const scene = page.locator('#scene')
  const steps = (n) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.advance()
    }, n)
  await steps(1)
  await page.keyboard.down('d')
  await page.keyboard.down('Space')
  await steps(18)
  await page.keyboard.up('Space')
  await page.keyboard.up('d')
  await steps(6)
  assert.equal(await page.locator('#counter').textContent(), '1/100')
  await page.keyboard.press('m')
  assert.equal(await scene.getAttribute('data-phase'), 'map')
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
  assert.equal(await page.locator('#counter').textContent(), '1/100')
  await page.locator('#map').click()
  await page.locator('#again').click()
  assert.equal(await scene.getAttribute('data-phase'), 'confirm')
  await page.locator('#again').click()
  assert.equal(await page.locator('#counter').textContent(), '0/100')
})

test('World 4-04 returns to Sunset Lake with only campfire discoveries on reload and Back', async (t) => {
  const page = await openSite(t, 390, 844, 1, true)
  await checkCampfires(page, 'https://site.test', '/404.html')
})

test('World 4-04 can run and jump with two independent touches', async (t) => {
  if (browser.browserType() !== chromium) return t.skip('Multi-touch injection uses Chromium CDP')
  const page = await openSite(t, 390, 844, 2, true, true)
  await page.goto('https://site.test/404.html')
  const client = await page.context().newCDPSession(page)
  const point = async (key, id) => {
    const box = await page.locator('[data-key=' + key + ']').boundingBox()
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const right = await point('right', 1)
  const jump = await point('jump', 2)
  await page.evaluate(() => window.advance())
  await touch('touchStart', right)
  await touch('touchStart', right, jump)
  await page.evaluate(() => {
    for (let i = 0; i < 18; i++) window.advance()
  })
  await touch('touchEnd', jump)
  assert.equal(await page.locator('.down').getAttribute('data-key'), 'right')
  await touch('touchEnd', right)
  await page.evaluate(() => {
    for (let i = 0; i < 6; i++) window.advance()
  })
  assert.equal(await page.locator('.down').count(), 0)
  assert.equal(await page.locator('#counter').textContent(), '1/100')
  await page.keyboard.press('r')
  assert.equal(await page.locator('#counter').textContent(), '1/100')
  assert.equal(await page.locator('#scene.playing').count(), 1)
})
