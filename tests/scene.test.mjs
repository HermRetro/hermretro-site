import { test } from 'node:test'
import assert from 'node:assert/strict'
import { themes, tint } from '../src/scene/palette.js'
import { follow, gather, leave, lure } from '../src/scene/touch.js'

test('Every sky recolors the scenery and Sunset leaves it alone', () => {
  assert.equal(tint(0)('#584568'), '#584568')
  for (const theme of [1, 2]) {
    const shade = tint(theme)
    assert.equal(shade(themes[0].sky[3]), themes[theme].sky[3])
    assert.match(shade('#584568'), /^#[0-9a-f]{6}$/)
    assert.notEqual(shade('#584568'), '#584568')
  }
})

test('Nearby fireflies gather around the cursor and leave with it', () => {
  const layout = { W: 1280, zoom: 1, stageWidth: 1280 }
  const far = [1200, 1900]
  const distance = () => {
    const [x, y] = lure(700, 1500, 1, time)
    return Math.hypot(x - 600, y - 1400)
  }
  let time = 0
  const wait = (seconds) => {
    for (const end = time + seconds; time < end;) gather(1000, (time += 0.05), layout)
  }
  wait(1)
  const alone = distance()
  follow({ clientX: 600, clientY: 400, pointerType: 'touch' })
  wait(3)
  assert.equal(distance(), alone)
  follow({ clientX: 600, clientY: 400, pointerType: 'mouse' })
  wait(4)
  assert.ok(distance() < alone * 0.75, distance() + ' from ' + alone)
  assert.deepEqual(lure(...far, 1, time), [...far, 0])
  leave()
  wait(6)
  assert.ok(Math.abs(distance() - alone) < 1)
})
