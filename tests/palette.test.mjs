import { test } from 'node:test'
import assert from 'node:assert/strict'
import { themes, tint } from '../src/scene/palette.js'

test('Every sky recolors the scenery and Sunset leaves it alone', () => {
  assert.equal(tint(0)('#584568'), '#584568')
  for (const theme of [1, 2]) {
    const shade = tint(theme)
    assert.equal(shade(themes[0].sky[3]), themes[theme].sky[3])
    assert.match(shade('#584568'), /^#[0-9a-f]{6}$/)
    assert.notEqual(shade('#584568'), '#584568')
  }
})
