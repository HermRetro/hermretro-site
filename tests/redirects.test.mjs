import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canonical, checkRedirects } from '../tools/redirects.mjs'

test('Launch redirects keep the requested path and query with or without a separate HTTPS upgrade', async () => {
  for (const separate of [true, false]) {
    const visited = []
    await checkRedirects(async (url, options) => {
      assert.equal(options.redirect, 'manual')
      const { origin, pathname, search } = new URL(url)
      visited.push(origin)
      const host =
        separate && origin === 'http://www.hermretro.com' ? 'https://www.hermretro.com' : canonical
      return Response.redirect(host + pathname + search, 301)
    })
    assert.equal(visited.length, separate ? 4 : 3)
  }
})

test('Launch checks reject loops, temporary redirects, login pages and lost queries', async () => {
  for (const reply of [
    (url) => Response.redirect(url, 301),
    (url) => Response.redirect(url.replace('http:', 'https:'), 302),
    () => new Response('sign in'),
    () => Response.redirect('https://example.com', 301),
    () => Response.redirect(canonical + '/missing/deep/trail', 308),
  ])
    await assert.rejects(checkRedirects(reply))
})
