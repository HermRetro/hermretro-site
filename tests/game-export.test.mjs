import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { createServer } from 'vite'
import { siteConfig } from '../vite.config.js'
import { missingPages } from './variant.mjs'
import { verifyGame } from '../tools/game-export.mjs'
import manifest from '../vendor/world-404.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const { game, postcard } = await missingPages()
const entry = readFileSync('public/404.html', 'utf8').match(/src="\/([^"]+\.js)"/)[1]

test('The website copies the verified game intact without an engine dependency', () => {
  assert.equal(pkg.dependencies?.['@hermretro/hermatic-engine'], undefined)
  assert.equal(pkg.devDependencies?.['@hermretro/hermatic-engine'], undefined)
  const files = verifyGame('public', manifest)
  assert.deepEqual(verifyGame(game, manifest), files)
  assert.deepEqual(
    readdirSync(game + '/assets/world-404').sort(),
    [...files.keys()]
      .filter((f) => f.startsWith('assets/'))
      .map((f) => f.split('/').at(-1))
      .sort(),
  )
})

test('The postcard build contains no playable export, even at a direct asset URL', () => {
  const files = readdirSync(postcard, { recursive: true })
  assert.ok(files.includes('404.html'))
  assert.ok(!files.includes('assets/world-404'))
  for (const path of files.filter((name) => /\.(html|js|css)$|^_headers$/.test(name))) {
    assert.doesNotMatch(
      readFileSync(postcard + '/' + path, 'utf8'),
      /world-404|hermretro\.world404/,
      path,
    )
  }
})

for (const enabled of [false, true]) {
  test('Vite dev serves the selected 404 with game set to ' + enabled, async (t) => {
    const server = await createServer({
      ...siteConfig({ mode: 'development', game: enabled }),
      configFile: false,
      server: { host: '127.0.0.1', port: 0, hmr: false },
      logLevel: 'error',
    })
    t.after(() => server.close())
    await server.listen()
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port
    for (const [path, status] of [
      ['/404', 200],
      ['/404.html', 200],
      ['/missing/deep/trail?game=1', 404],
    ]) {
      const response = await fetch(origin + path, { headers: { Accept: 'text/html' } })
      assert.equal(response.status, status, path)
      const html = await response.text()
      assert.equal(html.includes('/assets/world-404/'), enabled, path)
      assert.equal(html.includes('/src/postcard/'), !enabled, path)
    }
    const script = await fetch(origin + '/' + entry)
    assert.equal(script.status, enabled ? 200 : 404)
  })
}

test('A modified, uncommitted or out-of-scope export cannot replace the 404 game', () => {
  const files = { ...manifest.files, '404.html': 'invalid' }
  assert.throws(() => verifyGame('public', { ...manifest, files }), /checksum mismatch/)
  assert.throws(() => verifyGame('public', { ...manifest, revision: null }), /clean commit/)
  assert.throws(
    () => verifyGame('public', { ...manifest, files: { '../index.html': '' } }),
    /Unexpected game asset/,
  )
  const partial = { ...manifest.files }
  delete partial[entry]
  assert.throws(() => verifyGame('public', { ...manifest, files: partial }), /Unbundled game reference/)
})

test('The game stays off the homepage and sitemap and ships without editing tools', () => {
  const files = readdirSync(game, { recursive: true })
  assert.ok(files.includes('404.html'))
  assert.ok(!files.includes('editor'))
  for (const file of ['index.html', 'sitemap.xml']) {
    assert.doesNotMatch(
      readFileSync(game + '/' + file, 'utf8'),
      /404\.html|world-404|hermatic-engine|\/editor\//,
    )
  }
  for (const file of files.filter((file) => file.endsWith('.js'))) {
    assert.doesNotMatch(
      readFileSync(game + '/' + file, 'utf8'),
      /worldPreview|__world\/save|hermretro\.editor|editor\/frame/,
    )
  }
})
