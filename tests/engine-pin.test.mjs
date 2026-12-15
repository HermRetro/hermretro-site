import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import manifest from '../package.json' with { type: 'json' }
import lock from '../package-lock.json' with { type: 'json' }

test('The installed 404 shell and locked source archive match the engine pin', () => {
  const name = '@hermretro/hermatic-engine'
  const pin = manifest.dependencies[name]
  const [, commit] = /^file:vendor\/hermatic-engine-([a-f0-9]{40})\.tgz$/.exec(pin)
  const archive = readFileSync(pin.slice(5))
  const entry = lock.packages['node_modules/' + name]
  assert.equal(entry.resolved, pin)
  assert.equal(entry.integrity, 'sha512-' + createHash('sha512').update(archive).digest('base64'))
  // Git writes the commit ID in the global PAX header.
  assert.ok(
    gunzipSync(archive)
      .subarray(0, 1024)
      .includes('comment=' + commit + '\n'),
  )
  const template = readFileSync('node_modules/' + name + '/404.html', 'utf8')
  assert.equal(
    readFileSync('404.html', 'utf8'),
    template
      .replace('/games/world-404/world.css', '/src/world-404.css')
      .replace('/games/world-404/main.js', '/src/world-404.js'),
  )
})

test('The game stays off the homepage and sitemap and ships without editing tools', () => {
  const files = readdirSync('dist', { recursive: true })
  assert.ok(files.includes('404.html'))
  assert.ok(!files.includes('editor'))
  for (const file of ['index.html', 'sitemap.xml']) {
    assert.doesNotMatch(
      readFileSync('dist/' + file, 'utf8'),
      /404\.html|world-404|hermatic-engine|\/editor\//,
    )
  }
  for (const file of files.filter((file) => file.endsWith('.js'))) {
    assert.doesNotMatch(
      readFileSync('dist/' + file, 'utf8'),
      /worldPreview|__world\/save|hermretro\.editor|editor\/frame/,
    )
  }
})
