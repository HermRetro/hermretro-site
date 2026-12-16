import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { verifyGame } from '../tools/game-export.mjs'
import manifest from '../vendor/world-404.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

test('The website copies the verified game intact without an engine dependency', () => {
  assert.equal(pkg.dependencies?.['@hermretro/hermatic-engine'], undefined)
  assert.equal(pkg.devDependencies?.['@hermretro/hermatic-engine'], undefined)
  const files = verifyGame('public', manifest)
  assert.deepEqual(verifyGame('dist', manifest), files)
  assert.deepEqual(
    readdirSync('dist/assets/world-404').sort(),
    [...files.keys()]
      .filter((f) => f.startsWith('assets/'))
      .map((f) => f.split('/').at(-1))
      .sort(),
  )
})

test('A modified, uncommitted or out-of-scope export cannot replace the 404 game', () => {
  const files = { ...manifest.files, '404.html': 'invalid' }
  assert.throws(() => verifyGame('public', { ...manifest, files }), /checksum mismatch/)
  assert.throws(() => verifyGame('public', { ...manifest, revision: null }), /clean commit/)
  assert.throws(
    () => verifyGame('public', { ...manifest, files: { '../index.html': '' } }),
    /Unexpected game asset/,
  )
  const partial = { ...manifest.files }
  const entry = readFileSync('public/404.html', 'utf8').match(/src="\/([^"]+\.js)"/)[1]
  delete partial[entry]
  assert.throws(() => verifyGame('public', { ...manifest, files: partial }), /Unbundled game reference/)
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
