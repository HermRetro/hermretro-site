import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeRoute } from '../src/route.js'
import { measure } from '../src/layout.ts'

for (const [width, height, dpr] of [
  [390, 844, 3],
  [1280, 800, 1],
  [3440, 1440, 1],
  [3840, 2160, 2],
]) {
  test('Only accelerate outside the viewport at ' + width, () => {
    const layout = measure(width, height, dpr)
    const { total, route, followStep, nearest } = makeRoute(layout)
    assert.equal(nearest(0), 0)
    assert.equal(nearest(layout.finish), route.length - 1)
    const dt = 1 / 60
    const step = dt * 0.96
    const y = route[0].y
    // A distant scroll target alone never increases visible movement speed.
    assert.equal(followStep(dt, 0, total, 0), step)
    assert.equal(followStep(dt, 0, route[1].t, 0), step)
    const boosted = followStep(dt, layout.finish - layout.rise, total, 0)
    assert.ok(boosted > step && boosted <= step * 1.35)
    // Still out of sight but near the edge, in either direction.
    assert.equal(followStep(dt, y + 12, total, 0), step)
    assert.equal(followStep(dt, 0, 0, total) < -step, true)
    const endY = route.at(-1).y
    assert.equal(followStep(dt, endY - layout.sceneHeight - layout.heroSize - 12, 0, total), -step)
  })
}
