import { clamp, lerp, ease } from './math.js'
function position(a, b, u) {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - (b.curve || 0) * u * (1 - u) }
}

// X, foot height, jump apex, ledge width, coin count
export function makeRoute({ phone, S, rise, sceneHeight, heroSize, finish }) {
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
        [23, 1774, 16, 39, 1],
        [57, 1947, 15, 0, 0],
        [195, 1947, 0, 0, 2],
        [309, 1947, 0, 0, 2],
        [365, 2100, 23, 46, 1],
        [349, 2270, 23, 68, 1],
        [344, 2392, 26, 67, 1],
        [349, 2541, 24, 69, 1],
        [195, 2616, 27, 0, 0],
        [54, 2741, 22, 72, 1],
        [40, 2960, 21, 66, 1],
        [66, 3036, 20, 73, 1],
        [52, 3154, 18, 70, 1],
        [50, 3324, 23, 73, 0],
        [151, 3351, 27, 0, 2],
        [263, 3351, 0, 0, 2],
        [346, 3495, 23, 68, 1],
        [349, 3675, 24, 65, 1],
        [356, 3856, 20, 60, 1],
        [243, 3970, 30, 68, 1],
        [264, 4140, 20, 58, 1],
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
  const route = [],
    platforms = [],
    coins = []
  let total = 0
  stops.forEach(([x, y, lift = 0, pw = 0, count = 0], i) => {
    const prev = route[i - 1],
      v = { x, y, lift, pw, i }
    if (prev) {
      const dx = x - prev.x,
        dy = y - prev.y
      if (lift) {
        const a = Math.sqrt(Math.max(0, -dy) + lift),
          b = Math.sqrt(Math.max(0, dy) + lift)
        v.curve = (a + b) ** 2
        v.duration = (a + b) * Math.sqrt(2 / (phone ? 1310 : 1760))
      } else v.duration = Math.max(0.14, Math.abs(dx) / (phone ? 214 : 375))
      total += v.duration
      for (let j = 0; j < count; j++) {
        const u =
          phone && i === 29
            ? 0.45
            : !phone && i === 3
              ? 0.91
              : i === 2
                ? 0.22 + 0.205 * j
                : count === 1 && dy > 100
                  ? 0.8
                  : (j + 1) / (count + 1)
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
  // Center each stretch of the route around the corresponding section.
  const anchors = phone
    ? [
        [0, 0],
        [2, 142],
        [3, 310],
        [5, 835 + rise * 0.62],
        [9, 1190],
        [13, 1560 + rise * 0.5],
        [16, 1910],
        [19, 2330 + rise * 0.5],
        [22, 2610],
        [25, 3090 + rise * 0.5],
        [29, 3450],
        [31, 3650],
        [34, 3810],
      ]
    : [
        [0, 0],
        [2, 148],
        [3, 341],
        [5, 858],
        [8, 1150],
        [12, 1630],
        [16, 2000],
        [19, 2440],
        [22, 2710],
        [25, 3260],
        [29, 3600],
        [31, 3790],
        [34, 3970],
      ]
  for (let i = 1; i < anchors.length; i++) {
    const [a, y] = anchors[i - 1],
      [b, Y] = anchors[i]
    for (let k = a; k <= b; k++)
      route[k].scroll = (lerp(y, Y, (k - a) / (b - a)) * finish) / anchors.at(-1)[1]
  }
  for (const v of route) {
    const foot = v.y + rise
    v.scroll = clamp(
      v.scroll,
      Math.max(0, foot - sceneHeight + 18),
      Math.max(0, Math.min(finish, foot - heroSize - 16)),
    )
  }
  route[0].scroll = 0
  route.at(-1).scroll = finish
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
    let n = 0
    while (n < route.length - 1 && y >= (route[n].scroll + route[n + 1].scroll) / 2) n++
    return n
  }

  let flightBoost = 0
  function followStep(dt, viewTop, target, t) {
    const remaining = target - t,
      direction = Math.sign(remaining)
    const distance = 0.96 * dt
    // Check the whole sprite, including its predicted position at the fastest next step.
    const before = pose(t).y
    const after = pose(t + direction * Math.min(Math.abs(remaining), distance * 1.35)).y
    const actualScale = Math.max(S, heroSize / 38)
    const above = viewTop - Math.max(before, after) - S * 3
    const below = Math.min(before, after) - actualScale * 44 - (viewTop + sceneHeight)
    const gap = Math.max(above, below)
    const margin = 36 * actualScale
    const allowed = ease(clamp((gap - margin) / (3 * margin), 0, 1))
    flightBoost = Math.min(allowed, flightBoost + dt * 3)
    const step = distance * (1 + 0.35 * flightBoost)
    return clamp(remaining, -step, step)
  }

  return { route, platforms, coins, total, pose, nearest, followStep }
}
