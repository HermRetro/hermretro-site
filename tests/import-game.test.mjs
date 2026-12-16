import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { installGame } from '../tools/game-export.mjs'

test('A failed import preserves the installed game and a rollback retires only old game assets', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'game-import-'))
  t.after(() => {
    assert.deepEqual(readdirSync(dir).sort(), ['build', 'public', 'vendor'])
    rmSync(dir, { recursive: true })
  })
  const source = join(dir, 'build')
  const target = join(dir, 'public')
  mkdirSync(join(source, 'assets/world-404'), { recursive: true })
  function prepare(id) {
    const js = 'assets/world-404/' + id + '.js'
    const css = 'assets/world-404/theme.css'
    const entry =
      '<link rel="stylesheet" href="/' + css + '"><script type="module" src="/' + js + '"></script>'
    const files = {}
    for (const [name, body] of Object.entries({ '404.html': entry, [js]: id, [css]: 'body{}' })) {
      writeFileSync(join(source, name), body)
      files[name] = createHash('sha256').update(body).digest('hex')
    }
    const manifest = {
      format: 1,
      id: 'world-404',
      entry: '404.html',
      revision: id.repeat(40),
      engineRevision: 'f'.repeat(40),
      files,
    }
    writeFileSync(join(source, 'manifest.json'), JSON.stringify(manifest))
  }
  prepare('a')
  installGame(source, dir)
  writeFileSync(join(target, 'index.html'), 'home')
  prepare('b')
  writeFileSync(join(source, 'assets/world-404/b.js'), 'broken')
  assert.throws(() => installGame(source, dir), /checksum mismatch/)
  assert.match(readFileSync(join(target, '404.html'), 'utf8'), /a\.js/)
  prepare('b')
  installGame(source, dir)
  assert.deepEqual(readdirSync(join(target, 'assets/world-404')).sort(), ['b.js', 'theme.css'])
  prepare('a')
  installGame(source, dir)
  assert.deepEqual(readdirSync(join(target, 'assets/world-404')).sort(), ['a.js', 'theme.css'])
  assert.equal(readFileSync(join(target, 'index.html'), 'utf8'), 'home')
})

import { execFileSync } from 'node:child_process'
import { unpackGame } from '../tools/game-release.mjs'
import { digest } from '../tools/upstream.mjs'
import manifest from '../vendor/world-404.json' with { type: 'json' }

test('The hosted release includes only verified browser content, with no path extraction', () => {
  const archive = execFileSync('tar', ['-czf', '-', ...Object.keys(manifest.files)], {
    cwd: 'public',
    maxBuffer: 16 * 1024 * 1024,
  })
  const pin = { ...manifest, archiveSha256: digest(archive) }
  assert.deepEqual([...unpackGame(pin, archive).keys()], Object.keys(pin.files))
  assert.throws(() => unpackGame(pin, Buffer.from('invalid')), /archive checksum/)
  assert.throws(
    () => unpackGame({ ...pin, files: { '../outside': 'bad' } }, archive),
    /Unexpected game asset/,
  )
  assert.throws(() => unpackGame({ ...pin, files: { '404.html': 'bad' } }, archive), /checksum mismatch/)
})
