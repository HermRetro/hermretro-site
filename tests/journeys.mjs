import assert from 'node:assert/strict'

export async function controlClock(page) {
  await page.addInitScript(() => {
    let frame,
      now = 0
    window.requestAnimationFrame = (callback) => {
      frame = callback
      return 1
    }
    window.advance = (ms = 50) => {
      frame((now += ms))
      const scene = document.querySelector('#scene')
      if (!scene?.dataset.stream) return
      // Module downloads use real time even while the game clock is frozen.
      return new Promise((resolve, reject) => {
        const observer = new MutationObserver(settled)
        const timeout = setTimeout(() => finish(Error('Scene import timed out')), 15000)
        function finish(error) {
          clearTimeout(timeout)
          observer.disconnect()
          if (error) reject(error)
          else resolve()
        }
        function settled() {
          if (scene.dataset.stream === 'loading') return
          finish(scene.dataset.stream ? Error('Scene import failed') : null)
        }
        observer.observe(scene, { attributes: true, attributeFilter: ['data-stream'] })
        settled()
      }).then(() => frame(now))
    }
  })
}

export async function checkArrival(page) {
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
}

export async function checkScreen(page) {
  const colors = await page.locator('#player canvas').evaluate((canvas) => {
    const data = canvas.getContext('2d').getImageData(0, 0, 160, 144)
    return new Set(new Uint32Array(data.data.buffer)).size
  })
  assert.ok(colors >= 8, 'Cartridge should display a complete frame on launch')
}

export async function checkTouchPlay(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.device').tap()
  await page.waitForSelector('#player[data-state=playing] .face img')
  assert.equal(
    await page.locator('.face img').getAttribute('src'),
    await page
      .locator('.device img')
      .first()
      .evaluate((img) => img.src),
  )
  await checkScreen(page)
  const start = await page.locator('#player canvas').evaluate((c) => c.toDataURL())
  const changed = () =>
    page.waitForFunction(
      (original) => document.querySelector('#player canvas').toDataURL() !== original,
      start,
    )
  await page.locator('[data-key=start]').tap()
  await changed()
  await page.setViewportSize({ width: 568, height: 320 })
  await page.waitForFunction(() => innerWidth > innerHeight)
  assert.ok(
    await page
      .locator('#player')
      .evaluate((d) => d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1),
  )
  await page.locator('[data-key=B]').tap()
  await page.locator('#sound').tap()
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
  await page.locator('#sound').tap()
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
  await page.evaluate(() => {
    window.pad = { mapping: 'standard', buttons: [], axes: [1] }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] })
  })
  await page.waitForSelector('[data-key=right].pressed')
  await page.evaluate(() => (window.pad.axes[0] = 0))
  await page.keyboard.down('ArrowLeft')
  await page.waitForSelector('[data-key=left].pressed')
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#player', { state: 'hidden' })
}

/** Play the opening of World 4-04 to its end, where she can walk. */
export async function enterWorld(page) {
  await page.evaluate(async () => {
    const scene = document.querySelector('#scene')
    const deadline = performance.now() + 60000
    while (scene.classList.contains('making')) {
      if (performance.now() > deadline) throw Error('The world was never finished')
      await window.advance(250)
      // The game downloads in real time behind the opening.
      await new Promise((resolve) => setTimeout(resolve, 4))
    }
  })
  assert.equal(await page.locator('#scene').getAttribute('data-phase'), 'playing')
}

export async function checkCampfires(page, origin, path) {
  const scene = page.locator('#scene')
  // Check the trail and its fires. A field note can be saved anywhere.
  const camp = () =>
    page.evaluate(() => {
      const { fires, seen } = JSON.parse(localStorage.getItem('hermretro.world404.camp.v2'))
      return { fires, seen }
    })
  await page.goto(origin + path)
  await enterWorld(page)
  const start = await page.locator('#avatar').boundingBox()
  async function checkStart() {
    await enterWorld(page)
    assert.equal(await scene.getAttribute('data-region'), 'Sunset Lake')
    assert.equal(await page.locator('#scene.playing').count(), 0)
    assert.deepEqual(await page.locator('#avatar').boundingBox(), start)
    assert.deepEqual(await camp(), saved)
    assert.ok(await page.locator('#journal').isHidden())
  }
  // The road west leads past the cabin to the first campfire in the pines.
  async function walk() {
    await page.evaluate(() => window.advance())
    await page.keyboard.down('a')
    await page.evaluate(async () => {
      for (let i = 0; i < 21; i++) await window.advance(250)
    })
    assert.equal(await scene.getAttribute('data-region'), 'Whispering Pines')
    const atFire = await camp()
    assert.equal(atFire.fires.length, 2)
    await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await window.advance(250)
    })
    await page.keyboard.up('a')
    assert.deepEqual(await camp(), atFire, 'walking past the fire must not save the next stretch')
    return atFire
  }
  const saved = await walk()
  await page.reload()
  await checkStart()
  await walk()
  await page.locator('#home').click()
  await page.waitForURL(origin + '/')
  await page.goBack()
  await checkStart()
  // Browser automation may disable the back/forward cache. Exercise its event explicitly.
  await walk()
  await page.keyboard.press('m')
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  )
  await checkStart()
  await page.keyboard.press('m')
  assert.match(await page.locator('#stats').textContent(), /2\/14 fires/)
  await page.locator('#again').click()
  await page.locator('#resume').click()
  await page.reload()
  await checkStart()
  await page.keyboard.press('m')
  await page.locator('#again').click()
  await page.locator('#again').click()
  await page.reload()
  await enterWorld(page)
  assert.equal((await camp()).fires.length, 1)
}
