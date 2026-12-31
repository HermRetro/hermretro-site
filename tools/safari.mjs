import assert from 'node:assert/strict'
import { By, until } from 'selenium-webdriver'
import { Driver } from 'selenium-webdriver/safari.js'
import { preview } from 'vite'
import { COMING_SOON, ENABLE_404_GAME } from '../vite.config.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
let driver
try {
  driver = await Driver.createSession()
  const find = async (selector) => {
    const el = await driver.wait(until.elementLocated(By.css(selector)), 15000, selector)
    return driver.wait(until.elementIsVisible(el), 15000, selector)
  }
  const click = async (selector) => (await find(selector)).click()
  console.log('Safari', (await driver.getCapabilities()).getBrowserVersion())
  // The desktop layout reads the viewport during module evaluation.
  await driver.manage().window().setRect({ x: 0, y: 0, width: 1280, height: 900 })
  await driver.get(origin)
  assert.match(await driver.getTitle(), /HermRetro/)
  try {
    await find('main.ready h1')
  } catch (error) {
    // Reuse the document's module map to surface a rejected startup import.
    // Diagnostics never turn a failed page load into a passing check.
    const state = await driver.executeAsyncScript(function (done) {
      const status = {
        viewport: [innerWidth, innerHeight],
        ready: document.readyState,
        layout: document.querySelector('main')?.className,
        heading: document.querySelector('h1')?.getBoundingClientRect().toJSON(),
      }
      const entry = document.querySelector('script[type=module]')?.src
      if (!entry) return done(status)
      import(entry).then(
        () => done(status),
        (reason) => done({ ...status, error: String(reason), stack: reason?.stack }),
      )
    })
    console.error('Safari homepage', state)
    throw error
  }
  if (COMING_SOON) {
    assert.equal(await (await find('.copy .coming-soon')).getAttribute('textContent'), 'Coming Soon')
    assert.equal((await driver.findElements(By.css('.install, #install, .needs, .nav a'))).length, 0)
  } else {
    await click('.copy .install')
    const link = await find('#install[open] a.action')
    assert.match(await link.getAttribute('href'), /^hermes:\/\/plugin\/install/)
    await click('#install .close')
  }
  for (const [i, slug] of [
    [3, 'clover-cup'],
    [1, 'apex-sprint-gp'],
  ]) {
    await click('.game:nth-child(' + i + ') button')
    await find('main[data-world="' + slug + '"]')
    await click('.shelf .launch')
    await find('#player[data-state=playing] canvas')
    assert.ok((await (await find('#download')).getAttribute('href')).endsWith('/roms/' + slug + '.gbc'))
    await click('#player .close')
    await driver.wait(until.elementIsNotVisible(await driver.findElement(By.css('#player'))), 5000)
  }
  await driver.get(origin + '/missing/deep/trail')
  if (ENABLE_404_GAME) {
    await find('#scene[data-region="Sunset Lake"]')
    await click('#map')
    await find('#journal[open]')
  } else {
    await find('#fallback canvas')
    await click('#home')
    await find('main.ready h1')
  }
  console.log('Passed homepage, picking and playing two games and the missing page')
  if (process.env.DISCOVER_SMOKE === 'true') {
    const { checkDiscover } = await import('./safari-discover.mjs')
    await checkDiscover(driver, find, click)
  }
} finally {
  try {
    await driver?.quit()
  } finally {
    await server.close()
  }
}
