import { clamp, lerp, ease } from './math.js'
function position(a, b, u) {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - (b.curve || 0) * u * (1 - u) }
}

// X, foot height, jump apex, ledge width, coin count
export function makeRoute({ phone, W, S, rise, sceneHeight, heroSize, finish }) {
  const stops = phone
    ? [
        [107, 678],
        [145, 678, 0, 0, 0],
        [252, 775, 102, 68, 3],
        [336, 853, 30, 65, 1],
        [342, 1040, 20, 0, 0],
        [205, 1040, 0, 0, 2],
        [67, 1040, 0, 0, 2],
        [20, 1202, 16, 37, 1],
        [20, 1381, 24, 37, 1],
        [22, 1555, 23, 38, 1],
        [47, 1640, 20, 72, 1],
        [20, 1774, 16, 37, 1],
        [57, 1947, 15, 0, 0],
        [195, 1947, 0, 0, 2],
        [309, 1947, 0, 0, 2],
        [365, 2100, 23, 46, 1],
        [349, 2270, 23, 68, 1],
        [344, 2392, 26, 67, 1],
        [349, 2541, 24, 69, 1],
        [195, 2616, 27, 0, 0],
        [54, 2862, 22, 72, 1],
        [40, 2960, 21, 66, 1],
        [66, 3036, 20, 73, 1],
        [52, 3154, 18, 70, 1],
        [32, 3378, 23, 48, 1],
        [122, 3506, 27, 0, 0],
        [267, 3506, 0, 0, 0],
        [346, 3575, 23, 68, 1],
        [349, 3675, 24, 65, 1],
        [356, 3856, 20, 60, 1],
        [243, 3970, 30, 68, 1],
        [318, 4110, 20, 58, 1],
        [210, 4310, 26, 74, 0],
        [188, 4424, 34, 0, 2],
        [115, 4424, 0, 0, 1],
      ]
    : [
        [585, 702],
        [630, 702, 0, 0, 0],
        [900, 827, 47, 151, 3],
        [1092, 933, 52, 145, 1],
        [1060, 1131, 36, 0, 1],
        [658, 1131, 0, 0, 3],
        [218, 1131, 0, 0, 3],
        [78, 1319, 39, 124, 1],
        [79, 1538, 39, 125, 1],
        [218, 1710, 46, 140, 1],
        [470, 1751, 55, 133, 2],
        [752, 1788, 75, 0, 2],
        [948, 1788, 0, 0, 2],
        [1131, 1788, 0, 0, 2],
        [1230, 2014, 42, 85, 1],
        [1220, 2235, 40, 95, 1],
        [1106, 2410, 42, 147, 1],
        [1049, 2601, 48, 154, 1],
        [905, 2750, 42, 0, 1],
        [640, 2750, 72, 0, 2],
        [375, 2750, 72, 0, 2],
        [133, 2897, 45, 147, 2],
        [75, 3100, 35, 123, 1],
        [179, 3308, 40, 154, 1],
        [452, 3346, 62, 158, 2],
        [800, 3405, 75, 0, 3],
        [995, 3405, 0, 0, 2],
        [1170, 3576, 51, 114, 1],
        [1191, 3795, 49, 132, 1],
        [1174, 4016, 41, 135, 1],
        [1130, 4182, 32, 142, 1],
        [1170, 4350, 40, 129, 1],
        [766, 4530, 42, 122, 1],
        [518, 4640, 32, 0, 2],
        [396, 4640, 0, 0, 1],
      ]
  const spots = phone ? { 20: 0.93, 29: 0.45, 30: 0.93 } : { 3: 0.91 }
  const underStudio = phone ? [] : [10, 11]
  const route = [],
    platforms = [],
    coins = []
  const fallTime = (height) => Math.sqrt((2 * height) / (phone ? 1310 : 1760))
  let total = 0
  stops.forEach(([x, y, lift = 0, pw = 0, count = 0], i) => {
    const prev = route[i - 1],
      v = { x, y, lift, pw, i }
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
      } else v.duration = Math.max(0.14, Math.abs(dx) / (phone ? 214 : 375))
      total += v.duration
      for (let j = 0; j < count; j++) {
        const spread = count === 1 && dy > 100 ? 0.8 : (j + 1) / (count + 1)
        const u = spots[i] ?? (i === 2 ? 0.22 + 0.205 * j : spread)
        const pt = position(prev, v, u)
        const above = pt.y - S * 17
        const coinY =
          !phone && i === 2 ? 658 - 15 * j : underStudio.includes(i) ? Math.max(above, 1686) : above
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
  // Section links frame the content independently of the character's idle height.
  const scale = finish / (phone ? 3810 : 3970)
  route[0].scroll = 0
  route[5].scroll = (phone ? 835 + rise * 0.62 : 858) * scale
  route[19].scroll = (phone ? 2330 + rise * 0.5 : 2440) * scale

  function pose(time) {
    let j = 1
    while (j < route.length - 1 && time > route[j].t) j++
    const a = route[j - 1],
      b = route[j],
      u = clamp((time - a.t) / b.duration, 0, 1),
      xy = position(a, b, u)
    return { ...xy, a, b, u, jump: b.curve, dy: b.y - a.y - (b.curve || 0) * (1 - 2 * u) }
  }
  function nearest(y, preferred) {
    if (y <= 0) return 0
    if (y >= finish) return route.length - 1
    const viewTop = y - rise
    const idealFoot = viewTop + sceneHeight * 0.57 + heroSize / 2
    let best,
      distance = Infinity
    for (const stop of route) {
      if (stop.y - heroSize < viewTop || stop.y > viewTop + sceneHeight) continue
      if (stop.i === preferred) return stop.i
      const dy = Math.abs(stop.y - idealFoot)
      if (dy < distance || (dy === distance && Math.abs(stop.x - W / 2) < Math.abs(best.x - W / 2))) {
        best = stop
        distance = dy
      }
    }
    return best?.i ?? (idealFoot < route[0].y ? 0 : route.length - 1)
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

  function followStep(dt, viewTop, target, t) {
    if (target === t) return 0
    const normal = 0.96 * dt
    const hidden = hiddenTime(viewTop, t, target > t)
    // Ease back to normal before re-entry, even on a long frame.
    const boost = ease(clamp((hidden - 0.06) / 0.8, 0, 1))
    const step = Math.max(normal, Math.min(normal * (1 + 19 * boost), hidden * 0.65))
    return clamp(target - t, -step, step)
  }

  return { route, platforms, coins, total, pose, nearest, followStep }
}
