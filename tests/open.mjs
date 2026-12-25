import { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright-core'
import { fileURLToPath } from 'node:url'
import { releaseHeaders } from '../tools/headers.mjs'
import { controlClock } from './journeys.mjs'

export const site = 'https://site.test/'
export let browser
before(async () => {
  const engine = process.env.BROWSER ?? 'chromium'
  const type = { chrome: chromium, chromium, firefox, webkit }[engine]
  browser = await type.launch({ executablePath: process.env[engine.toUpperCase() + '_PATH'] })
})
after(async () => {
  await browser?.close()
})

const { common } = releaseHeaders('dist')
export async function openSite(t, width, height, options = {}) {
  const {
    dpr = 1,
    controlTime,
    touch = false,
    userAgent,
    reduce,
    path = '',
    prepare,
    scripts,
    broken,
  } = options
  const page = await browser.newPage({
    viewport: { width, height },
    userAgent,
    javaScriptEnabled: scripts,
    deviceScaleFactor: dpr,
    hasTouch: touch,
    isMobile: touch && browser.browserType() !== firefox,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  t.after(async () => {
    await page.close()
    // A page that a test breaks on purpose may complain. Firefox does not, others do.
    if (!broken) assert.deepEqual(errors, [])
  })
  // Serve the production bundle directly from disk, with all external requests blocked.
  await page.route(/^https?:/, async (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin + '/' !== site) return route.abort()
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
  await prepare?.(page)
  await page.goto(site + path)
  // Firefox never answers a wait on a page that may not run scripts.
  if (scripts !== false) await page.evaluate(() => document.fonts.ready)
  assert.deepEqual(errors, [])
  return page
}
/** Ask for reduced motion, and wait until the page knows. */
export async function hold(page) {
  // A media query answers with the new setting before the page is told that it changed.
  const heard = await page.evaluateHandle(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    return {
      change: new Promise((done) => motion.addEventListener('change', () => done(), { once: true })),
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await heard.evaluate(({ change }) => change)
}
