import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boot } from '../games/harness.mjs'

async function play(t, slug) {
  const game = await boot(slug)
  t.after(game.close)
  function tap(key, wait = 3) {
    game.step(3, key)
    game.step(wait)
  }
  function retry(message, initial) {
    assert.equal(game.row(16), message)
    assert.equal(game.row(17), 'A RETRY')
    tap('A', 12)
    assert.equal(game.row(16), initial)
  }
  return { ...game, tap, retry }
}

test('Frog Post — palettes, splash, timeout, all three deliveries', async (t) => {
  const { step, row, tap, retry } = await play(t, 'frog-post')
  const frames = new Set()
  for (let i = 0; i < 3; i++) {
    frames.add(step(3).toString('base64'))
    tap('select')
  }
  assert.equal(frames.size, 3)
  tap('left', 30)
  retry('SPLASH!', 'LEFT / RIGHT')
  tap('right', 620)
  retry('TOO LATE!', 'LEFT / RIGHT')
  for (const route of ['RLRR', 'LRLRL', 'RRLLRR']) {
    for (const direction of route) tap(direction === 'R' ? 'right' : 'left', 22)
    step(60)
  }
  retry('ALL DELIVERED!', 'LEFT / RIGHT')
  assert.match(row(0), /1\/3$/)
})

test('Dead Letter Lighthouse — run out of lives, then catch six letters', async (t) => {
  const { step, row, tap, retry } = await play(t, 'dead-letter-lighthouse')
  tap('A', 900)
  retry('LOST AT SEA', 'A START')
  tap('A')
  let x = 72
  for (const [i, drop] of [72, 35, 107, 54, 120, 16].entries()) {
    const movement = Math.round((drop - x) / 2)
    if (movement) step(Math.abs(movement), movement < 0 ? 'left' : 'right')
    x += movement * 2
    for (let frames = 0; frames < 240 && row(0).endsWith(i + '/6'); frames += 4) step(4)
    step(3)
    assert.ok(row(0).endsWith(i + 1 + '/6'), row(0))
  }
  retry('MAIL SAVED!', 'A START')
})

test('Signal Lost — miss, retry, lock five targets, restart', async (t) => {
  const { step, row, tap, retry } = await play(t, 'signal-lost')
  tap('A')
  tap('A')
  retry('SIGNAL LOST', 'A START')
  tap('start')
  for (const [i, target] of [48, 112, 32, 96, 64].entries()) {
    // Watch the white cursor on the rendered scanline and press A inside the green zone.
    for (let frames = 0; frames < 320; frames += 2) {
      const frame = step(2)
      const pixel = (72 * 160 + target) * 4
      if (frame[pixel] > 230 && frame[pixel + 1] > 220 && frame[pixel + 2] > 170) {
        tap('A')
        break
      }
    }
    assert.ok(row(0).endsWith(i + 1 + '/5'), row(0))
  }
  retry('CONNECTED!', 'A START')
  tap('A')
  tap('B')
  assert.equal(row(16), 'A START')
})

test('Morning and Night downloads boot in the selected palette', async (t) => {
  const dusk = await play(t, 'frog-post')
  for (const name of ['night', 'morning']) {
    const variant = await play(t, 'frog-post-' + name)
    dusk.tap('select')
    assert.deepEqual(variant.step(2), dusk.step(2))
  }
})
