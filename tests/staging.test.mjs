import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkAccess } from '../tools/staging.mjs'

const project = 'hermretro-site.pages.dev'
const candidate = 'https://ab12cd34.' + project
const branch = 'https://dev.' + project
function protectedResponse(url, team = 'test.cloudflareaccess.com') {
  return Response.redirect('https://' + team + '/cdn-cgi/access/login/' + new URL(url).hostname, 302)
}

test('Staging probes the candidate, branch, both walkthroughs and bare Pages project anonymously', async () => {
  const visited = []
  const checked = await checkAccess(candidate + '/', async (url, options) => {
    assert.equal(options.redirect, 'manual')
    assert.deepEqual(options.headers, { Accept: 'text/html' })
    visited.push(url)
    return protectedResponse(url)
  })
  assert.equal(checked, candidate)
  assert.ok(visited.includes('https://' + project + '/'))
  for (const host of [candidate, branch]) {
    assert.ok(visited.includes(host + '/missing/deep/trail'))
    assert.ok(visited.includes(host + '/player/binjgb.wasm'))
    assert.equal(visited.filter((url) => url.startsWith(host) && url.endsWith('.mp4')).length, 2)
  }
})

test('Staging rejects public responses, ordinary redirects and a different Access team', async () => {
  for (const exposed of [candidate + '/', branch + '/roms/frog-post.gbc', 'https://' + project + '/']) {
    await assert.rejects(
      checkAccess(candidate, (url) =>
        url === exposed ? new Response('public') : protectedResponse(url),
      ),
      /returned 200/,
    )
  }
  await assert.rejects(checkAccess(candidate, () => protectedResponse(candidate, 'example.org')))
  await assert.rejects(
    checkAccess(candidate, (url) =>
      protectedResponse(url, url.startsWith(branch) ? 'other.cloudflareaccess.com' : undefined),
    ),
  )
  await assert.rejects(checkAccess('https://hermretro.com', protectedResponse))
})

test('Only the unused bare project can have no DNS entry', async () => {
  for (const absent of ['https://' + project, branch]) {
    const result = checkAccess(candidate, (url) => {
      if (url.startsWith(absent)) throw new Error('DNS', { cause: { code: 'ENOTFOUND' } })
      return protectedResponse(url)
    })
    if (absent === branch) await assert.rejects(result, /DNS/)
    else await result
  }
})
