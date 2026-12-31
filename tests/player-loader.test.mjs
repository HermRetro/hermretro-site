import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { boot } from '../games/harness.mjs'
import { loadCore } from '../src/games/emulator.js'

test('Play starts both core requests together and recovers from either failure', async (t) => {
  const scripts = []
  globalThis.window = {}
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    head: { append: (script) => scripts.push(script) },
  }
  t.after(() => {
    delete globalThis.window
    delete globalThis.document
  })
  const reads = []
  t.mock.method(globalThis, 'fetch', async (path, { signal }) => {
    assert.equal(path, '/player/binjgb.wasm')
    reads.push(signal)
    if (reads.length === 1) return new Response(null, { status: 503 })
    if (reads.length === 3) return new Response('<html></html>')
    return new Response(readFileSync(new URL('../public' + path, import.meta.url)))
  })

  const first = loadCore()
  assert.equal(loadCore(), first)
  assert.equal(scripts.length, 1)
  assert.equal(reads.length, 1)
  await assert.rejects(first, /Player unavailable/)

  // WASM failed before the script finished. Share that script until it fails too.
  const retry = loadCore()
  assert.equal(scripts.length, 1)
  scripts[0].onerror()
  await assert.rejects(retry, /Player unavailable/)
  assert.ok(reads[1].aborted)

  // A static fallback can return 200. Reject it before invoking the shipped core.
  const fallback = loadCore()
  assert.equal(scripts[1].src, '/player/binjgb.js')
  const source = readFileSync(new URL('../public/player/binjgb.js', import.meta.url), 'utf8')
  window.Binjgb = runInNewContext(source + ';Binjgb', {
    window,
    document,
    emulator: window.emulator,
    TextDecoder,
  })
  scripts[1].onload()
  await assert.rejects(fallback, /Player unavailable/)

  // Boot without a second fetch inside Binjgb.
  const ready = loadCore()
  const game = await boot('apex-sprint-gp', await ready)
  t.after(game.close)
  assert.equal(game.step(1).length, 160 * 144 * 4)
  assert.equal(loadCore(), ready)
  assert.equal(reads.length, 4)
  assert.equal(scripts.length, 2)
})
