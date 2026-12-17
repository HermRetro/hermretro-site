import assert from 'node:assert/strict'
import { By, until } from 'selenium-webdriver'
import { Driver } from 'selenium-webdriver/safari.js'
import { preview } from 'vite'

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
  await click('.copy .install')
  const link = await find('#install[open] a.action')
  assert.match(await link.getAttribute('href'), /^hermes:\/\/plugin\/install/)
  await click('#install .close')
  await click('.copy .watch')
  await click('.chapters [data-time="23"]')
  await driver.wait(
    () =>
      driver.executeScript(`
    const video = document.querySelector('#tour video')
    return video.readyState >= 2 && !video.seeking && video.currentTime >= 22.9 && video.currentTime < 31
  `),
    20000,
    'Seek to Style',
  )
  await click('.chapters [data-time="40"]')
  await driver.wait(
    () =>
      driver.executeScript(`
    const video = document.querySelector('#tour video')
    return video.readyState >= 2 && !video.seeking && video.currentTime >= 39.9
  `),
    20000,
    'Decoded walkthrough',
  )
  await click('#take-over')
  await find('#player[data-state=playing] canvas')
  assert.match(await (await find('#download')).getAttribute('href'), /\/roms\/apex-sprint-gp\.gbc$/)
  await click('#player .close')
  await click('[aria-label="Previous cartridge"]')
  await click('.slot .launch')
  await find('#player[data-state=playing] canvas')
  assert.match(await (await find('#download')).getAttribute('href'), /\/roms\/clover-cup\.gbc$/)
  await click('#player .close')
  await driver.get(origin + '/missing/deep/trail')
  await find('#scene[data-region="Sunset Lake"]')
  await click('#map')
  await find('#journal[open]')
  console.log('Passed homepage, install, video, takeover and 404 map')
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
