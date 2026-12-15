import assert from 'node:assert/strict'
import { releaseHeaders } from './headers.mjs'

// A deployment URL identifies the candidate. Also check the moving dev alias
// and the bare Pages hostname, which is outside the preview wildcard.
export async function checkAccess(url, request = fetch) {
  const { origin, hostname } = new URL(url)
  assert.match(origin, /^https:\/\/[a-f0-9]{8}\.hermretro-site\.pages\.dev$/)
  const base = hostname.slice(hostname.indexOf('.') + 1)
  const branch = 'https://dev.' + base
  const paths = [
    '/',
    '/missing/deep/trail',
    '/player/binjgb.wasm',
    '/roms/frog-post.gbc',
    ...releaseHeaders('dist').assets.filter((path) => path.endsWith('.mp4')),
  ]
  async function probe(host, path) {
    const response = await request(host + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
      headers: { Accept: 'text/html' },
    })
    await response.body?.cancel()
    const label = host + path + ' returned ' + response.status
    assert.ok([302, 303, 307].includes(response.status), label)
    const login = new URL(response.headers.get('location'))
    assert.match(login.origin, /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/, label)
    assert.ok(login.pathname.startsWith('/cdn-cgi/access/login/' + new URL(host).hostname), label)
    return login.origin
  }
  const team = await probe(origin, '/')
  for (const host of [origin, branch]) {
    for (const path of paths) {
      if (path === '/' && host === origin) continue
      assert.equal(await probe(host, path), team)
    }
  }
  // Before the first production build the bare project may have no DNS entry.
  try {
    assert.equal(await probe('https://' + base, '/'), team)
  } catch (error) {
    if (error.cause?.code !== 'ENOTFOUND') throw error
  }
  return origin
}

export async function signIn(browser, origin) {
  const page = await browser.newPage()
  try {
    console.log('Sign in to the preview in Chromium. The session stays in memory.')
    await page.goto(origin)
    await page.waitForURL(origin + '/', { timeout: 180000 })
    await page.waitForSelector('main.ready h1')
    const cookies = await page.context().cookies(origin)
    assert.ok(cookies.some((cookie) => cookie.name === 'CF_Authorization'))
    return { cookies, origins: [] }
  } finally {
    await page.close()
  }
}

if (import.meta.main) {
  const origin = await checkAccess(process.argv[2])
  console.log('Signed-out checks passed for the Pages project, dev and ' + origin)
}
