import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeRoute } from '../src/route.js'
import { measure } from '../src/layout.ts'
import { plan } from '../src/plan.js'
import * as walk from '../src/worlds/walk/map.js'
import * as drive from '../src/worlds/drive/map.js'
import * as sky from '../src/worlds/sky/map.js'
import * as cup from '../src/worlds/cup/map.js'

const worlds = { walk, drive, sky, cup }
const dt = 1 / 60
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' instead of ' + expected)
function lay(width, height, dpr, world = walk) {
  const layout = measure(width, height, dpr)
  const { start, end, hurry } = plan(layout.phone)
  const path = makeRoute(layout, [...start, ...world.stops(layout.phone), ...end])
  const follow = (dt, top, target, t) => path.followStep(dt, top, target, t, path.pose(t))
  return { ...layout, ...path, follow, pace: 0.96 * hurry }
}

for (const [width, height, dpr] of [
  [390, 844, 3],
  [1280, 800, 1],
  [568, 320, 2],
  [5120, 1440, 1],
  [3440, 1440, 1],
  [3840, 2160, 2],
]) {
  test('Only accelerate outside the viewport at ' + width, () => {
    const { total, route, follow, nearest, pace, ...layout } = lay(width, height, dpr)
    assert.equal(nearest(0), 0)
    assert.equal(nearest(layout.finish), route.length - 1)
    const step = dt * pace
    const { y } = route[0]
    // A distant scroll target alone never increases visible movement speed.
    near(follow(dt, 0, total, 0), step)
    near(follow(dt, 0, route[1].t, 0), step)
    near(follow(dt, layout.finish - layout.rise, total, 0), step * 20)
    // Still out of sight but near the edge, in either direction.
    near(follow(dt, y + 2, total, 0), step)
    near(follow(dt, 0, 0, total), -step * 20)
    const endY = route.at(-1).y
    near(follow(dt, endY - layout.sceneHeight - layout.heroSize - 2, 0, total), -step)
  })

  test('Speed depends on time to re-entry, including horizontal runs at ' + width, () => {
    const { route, pose, total, follow, pace, ...layout } = lay(width, height, dpr)
    const normal = pace * dt
    // A long run along the ground is all hidden even when just above the screen.
    const run = route.findIndex((stop, i) => i > 1 && !stop.curve && stop.duration > 0.8)
    const start = route[run - 1]
    near(follow(dt, start.y + 12, total, start.t), normal * 20)
    // At the same gap on a steep descent she is already about to appear.
    const crossing = start.t - 0.1
    const foot = pose(crossing).y
    near(follow(dt, foot + 12, total, crossing), normal)
    const bottom = foot - layout.heroSize - 12
    near(follow(dt, bottom - layout.sceneHeight, 0, crossing), -normal)
  })

  test('Idle on the visible landing closest to 57% at ' + width, () => {
    const { route, nearest, finish, rise, sceneHeight, heroSize } = lay(width, height, dpr)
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
    const { finish, rise, sceneHeight, heroSize, pose, follow, total, pace } = lay(width, height, dpr)
    for (const dt of [1 / 60, 0.06]) {
      for (const down of [true, false]) {
        const top = (down ? finish : 0) - rise
        const target = down ? total : 0
        let t = down ? 0 : total
        const hidden = () => (down ? pose(t).y < top : pose(t).y - heroSize > top + sceneHeight)
        for (let frame = 0; hidden(); frame++) {
          assert.ok(frame * dt < 3, 'Still hidden after three seconds')
          const step = follow(dt, top, target, t)
          t += step
          if (!hidden()) near(Math.abs(step), pace * dt)
        }
      }
    }
  })

  for (const [name, world] of Object.entries(worlds))
    test(`Whoever leads the ${name} world stays on the screen at ` + width, () => {
      const { finish, rise, sceneHeight, pose, goal } = lay(width, height, dpr, world)
      for (let y = 0; y <= finish; y += 5) {
        const foot = pose(goal(y)).y + rise - y
        assert.ok(foot > 0 && foot < sceneHeight, 'Foot at ' + foot + ' when scrolled to ' + y)
      }
    })
}

for (const [name, world] of Object.entries({ drive, sky, cup })) {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ])
    test(`The ride through ${name} follows the page without a jolt at ` + width, () => {
      const { route, follow } = lay(width, height, 1, world)
      const ride = route.filter((stop) => stop.s !== undefined)
      for (const [from, to] of [
        [ride[1], ride.at(-1)],
        [ride.at(-1), ride[1]],
      ]) {
        let t = from.t,
          pace = 0,
          frames = 0
        const span = Math.abs(to.t - from.t)
        while (t !== to.t) {
          assert.ok(++frames < 150, 'Still riding after 2.5 seconds')
          const step = follow(dt, 0, to.t, t)
          assert.ok(Math.abs(step) - pace < span * 0.08, 'Jolt at frame ' + frames)
          pace = Math.abs(step)
          t += step
        }
      }
    })
}
