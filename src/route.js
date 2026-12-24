import { clamp, lerp, ease } from './math.js'
import { plan } from './plan.js'
function position(a, b, u) {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - (b.curve || 0) * u * (1 - u) }
}

// X, foot height, jump apex, ledge width, coin count and, on a ride, the distance along its path
export function makeRoute(layout, stops) {
  const { phone, W, S, rise, sceneHeight, heroSize, finish } = layout
  const { hurry } = plan(phone)
  const route = [],
    platforms = [],
    coins = []
  const fallTime = (height) => Math.sqrt((2 * height) / (phone ? 1310 : 1760))
  let total = 0
  stops.forEach(([x, y, lift = 0, pw = 0, count = 0, s], i) => {
    const prev = route[i - 1],
      v = { x, y, lift, pw, i, s }
    if (prev) {
      const dx = x - prev.x,
        dy = y - prev.y
      if (lift) {
        v.apex = Math.min(prev.y, y) - lift
        const up = prev.y - v.apex,
          down = y - v.apex
        v.curve = (Math.sqrt(up) + Math.sqrt(down)) ** 2
        v.apexTime = total + fallTime(up)
        v.duration = fallTime(up) + fallTime(down)
      } else if (s !== undefined) v.duration = Math.hypot(dx, dy) / (phone ? 520 : 800)
      else v.duration = Math.max(0.14, Math.abs(dx) / (phone ? 214 : 375))
      total += v.duration
      for (let j = 0; j < count; j++) {
        const spread = count === 1 && dy > 100 ? 0.8 : (j + 1) / (count + 1)
        const u = i === 2 ? 0.22 + 0.205 * j : spread
        const pt = position(prev, v, u)
        const coinY = !phone && i === 2 ? 658 - 15 * j : pt.y - S * 17
        coins.push({
          x: pt.x,
          y: coinY,
          t: total - v.duration * (1 - u),
          phase: i === 2 ? j * 0.44 : i + j,
          got: false,
        })
      }
    }
    v.t = total
    route.push(v)
    if (pw) platforms.push(v)
  })
  function pose(time) {
    let j = 1
    while (j < route.length - 1 && time > route[j].t) j++
    const a = route[j - 1],
      b = route[j],
      u = clamp((time - a.t) / b.duration, 0, 1),
      xy = position(a, b, u)
    return { ...xy, a, b, u, jump: b.curve, dy: b.y - a.y - (b.curve || 0) * (1 - 2 * u) }
  }

  function nearest(y) {
    if (y <= 0) return 0
    if (y >= finish) return route.length - 1
    const viewTop = y - rise
    const idealFoot = viewTop + sceneHeight * 0.57 + heroSize / 2
    let best,
      distance = Infinity
    for (const stop of route) {
      if (stop.y - heroSize < viewTop || stop.y > viewTop + sceneHeight) continue
      const dy = Math.abs(stop.y - idealFoot)
      if (dy < distance || (dy === distance && Math.abs(stop.x - W / 2) < Math.abs(best.x - W / 2))) {
        best = stop
        distance = dy
      }
    }
    return best?.i ?? (idealFoot < route[0].y ? 0 : route.length - 1)
  }

  /** The time to be at. A ride also stops between two of its stops. */
  function goal(y) {
    const i = nearest(y),
      foot = y - rise + sceneHeight * 0.57 + heroSize / 2
    for (const [a, b] of [route.slice(Math.max(0, i - 1), i + 1), route.slice(i, i + 2)])
      if (a.s !== undefined && b?.s !== undefined && (foot - a.y) * (foot - b.y) < 0)
        return lerp(a.t, b.t, (foot - a.y) / (b.y - a.y))
    return route[i].t
  }

  // Measure hidden route time, so even a long horizontal run just outside the
  // viewport is fast. Both directions enter on the falling side of a jump:
  // the first landing below the top edge, or the last arc above the bottom edge.
  // Movement frames extend two pixels below the shoes and 80 above them.
  // Allow another pixel for snapping to the display grid.
  const pixel = heroSize / 76
  const reverseJumps = route.filter((stop) => stop.curve).reverse()
  function hiddenTime(viewTop, t, down) {
    const edge = down ? viewTop - 3 * pixel : viewTop + sceneHeight + 81 * pixel
    const foot = pose(t).y
    if (down ? foot >= edge : foot <= edge) return 0
    const jump = down
      ? route.find((stop) => stop.t >= t && stop.y >= edge)
      : reverseJumps.find((stop) => stop.apexTime < t && stop.apex <= edge)
    if (!jump?.curve) return 0
    const entry = jump.apexTime + fallTime(edge - jump.apex)
    return down ? entry - t : t - entry
  }

  // On foot she keeps one pace. A ride speeds up and slows down, and hurries when far behind.
  let pace = 0
  function glide(dt, left, normal) {
    const top = Math.max(normal / dt, 8 * (Math.abs(left) - 0.5))
    pace += (clamp(left * 8, -top, top) - pace) * (1 - Math.exp(-32 * dt))
    return Math.abs(left) < 0.0005 ? left : pace * dt
  }

  function followStep(dt, viewTop, target, t, here) {
    if (target === t || !dt) return (pace = 0)
    const normal = 0.96 * dt * hurry
    if (here.a.s !== undefined) return glide(dt, target - t, normal)
    const hidden = hiddenTime(viewTop, t, target > t)
    // Ease back to normal before re-entry, even on a long frame.
    const boost = ease(clamp((hidden - 0.06) / 0.8, 0, 1))
    const step = Math.max(normal, Math.min(normal * (1 + 19 * boost), hidden * 0.65))
    const move = clamp(target - t, -step, step)
    pace = move / dt
    return move
  }

  return { route, platforms, coins, total, pose, nearest, goal, followStep }
}
