import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeRoute } from '../src/route.js'
import { measure } from '../src/layout.ts'

for (const [width, height, dpr] of [
  [390, 844, 3],
  [1280, 800, 1],
  [568, 320, 2],
  [5120, 1440, 1],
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
    assert.equal(boosted, step * 20)
    // Still out of sight but near the edge, in either direction.
    assert.equal(followStep(dt, y + 2, total, 0), step)
    assert.equal(followStep(dt, 0, 0, total), -step * 20)
    const endY = route.at(-1).y
    assert.equal(followStep(dt, endY - layout.sceneHeight - layout.heroSize - 2, 0, total), -step)
  })

  test('Speed depends on time to re-entry, including horizontal runs at ' + width, () => {
    const layout = measure(width, height, dpr)
    const { route, pose, total, followStep } = makeRoute(layout)
    const dt = 1 / 60
    const normal = 0.96 * dt
    // A long run across the Studio is all hidden even when just above the screen.
    const start = route[4]
    assert.equal(followStep(dt, start.y + 12, total, start.t), normal * 20)
    // At the same gap on a steep descent she is already about to appear.
    const crossing = start.t - 0.1
    const foot = pose(crossing).y
    assert.equal(followStep(dt, foot + 12, total, crossing), normal)
    const bottom = foot - layout.heroSize - 12
    assert.equal(followStep(dt, bottom - layout.sceneHeight, 0, crossing), -normal)
  })

  test('Idle on the visible landing closest to 57% at ' + width, () => {
    const layout = measure(width, height, dpr)
    const { route, nearest } = makeRoute(layout)
    const { finish, rise, sceneHeight, heroSize } = layout
    for (let y = 1; y < finish; y += 5) {
      const foot = (stop) => stop.y + rise - y
      const distance = (stop) => Math.abs(foot(stop) - heroSize / 2 - sceneHeight * 0.57)
      const visible = route.filter((stop) => foot(stop) >= heroSize && foot(stop) <= sceneHeight)
      const idle = route[nearest(y)]
      assert.ok(visible.includes(idle))
      assert.ok(distance(idle) <= Math.min(...visible.map(distance)) + 1e-9)
    }
  })

  test('Catch up in both directions and enter at normal speed at ' + width, () => {
    const layout = measure(width, height, dpr)
    const { finish, rise, sceneHeight, heroSize } = layout
    const { pose, followStep, total } = makeRoute(layout)
    for (const dt of [1 / 60, 0.06]) {
      for (const down of [true, false]) {
        const top = (down ? finish : 0) - rise
        const target = down ? total : 0
        let t = down ? 0 : total
        const hidden = () => (down ? pose(t).y < top : pose(t).y - heroSize > top + sceneHeight)
        for (let frame = 0; hidden(); frame++) {
          assert.ok(frame * dt < 3, 'Still hidden after three seconds')
          const step = followStep(dt, top, target, t)
          t += step
          if (!hidden()) assert.equal(Math.abs(step), 0.96 * dt)
        }
      }
    }
  })
}
