import assert from 'node:assert/strict'

export const canonical = 'https://hermretro.com'

// A www request can upgrade to HTTPS before the hostname redirects. Never
// follow an off-site redirect, or accept a rewrite that drops the path/query.
export async function checkRedirects(request = fetch) {
  const path = '/missing/deep/trail?ref=launch&mode=a%2Fb'
  for (const start of [
    'http://hermretro.com',
    'http://www.hermretro.com',
    'https://www.hermretro.com',
  ]) {
    let current = start + path
    while (current !== canonical + path) {
      const res = await request(current, { redirect: 'manual', signal: AbortSignal.timeout(15000) })
      await res.body?.cancel()
      assert.ok([301, 308].includes(res.status), current + ' returned ' + res.status)
      const target = new URL(res.headers.get('location'), current).href
      const upgrade = current.startsWith('http://www.') && target === 'https://www.hermretro.com' + path
      assert.ok(upgrade || target === canonical + path, current + ' redirected to ' + target)
      current = target
    }
  }
}
