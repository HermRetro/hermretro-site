import { clamp, ease, lerp } from '../math.js'

export const chance = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}
export const mod = (n, by) => ((n % by) + by) % by
export const part = (u, from, to) => clamp((u - from) / (to - from), 0, 1)

/** An image that can be drawn at once, on the page and in a worker. */
export const picture = async (src) => createImageBitmap(await (await fetch(src)).blob())
/** Draw pieces of one sheet around their middle, or from their corner. */
export function stamper(sheet, where) {
  const put = (ctx, name, x, y, { frame = 0, wide = where[name][2], scale = 1 } = {}) => {
    const [left, top, , tall] = where[name]
    ctx.drawImage(
      sheet,
      ...[left + frame * wide, top, wide, tall],
      ...[Math.round(x), Math.round(y), wide * scale, tall * scale],
    )
  }
  const stamp = (ctx, name, x, y, options = {}) => {
    const { wide = where[name][2], scale = 1 } = options
    put(ctx, name, x - (wide * scale) / 2, y - (where[name][3] * scale) / 2, options)
  }
  return { put, stamp, size: (name) => where[name].slice(2) }
}
/** Points joined by a smooth curve, measured along its length. */
export function curve(points) {
  const spots = []
  let length = 0
  const mix = (a, b, c, d, u) =>
    0.5 *
    (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u)
  points.slice(1).forEach((to, i) => {
    const from = points[i],
      before = points[i - 1] ?? from,
      after = points[i + 2] ?? to
    for (let j = i ? 1 : 0; j <= 24; j++) {
      const [x, y] = [0, 1].map((k) => mix(before[k], from[k], to[k], after[k], j / 24))
      const last = spots.at(-1)
      if (last) length += Math.hypot(x - last.x, y - last.y)
      spots.push({ x, y, s: length })
    }
  })
  const at = (s) => {
    let j = 1
    while (j < spots.length - 1 && spots[j].s < s) j++
    const a = spots[j - 1],
      b = spots[j],
      u = clamp((s - a.s) / (b.s - a.s || 1), 0, 1)
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
  }
  return { at, length, stationAt: (y) => spots.find((spot) => spot.y >= y)?.s ?? length }
}
/** Stops for the walk along a path, from one station to another. */
export function follow(at, from, to, unit, { gap, coins = 0, lane = 0 }) {
  const count = Math.ceil((to - from) / gap)
  return Array.from({ length: count + 1 }, (_, i) => {
    const s = from + ((to - from) * i) / count
    const { x, y } = at(s, i ? 0 : lane)
    return [x * unit, y * unit, i ? 0 : 47, 0, coins && i % coins === 5 ? 1 : 0, s]
  })
}
// Each rival leads by its gap along the course, and is passed one after another.
const marks = [0, 0.12, 0.36, 0.55, 0.78, 1]
/** Where a field of four stands when its leader-to-be is `s` along the way. */
export function field(s, { start, finish }, gaps) {
  const share = clamp((s - start) / (finish - start), 0, 1)
  const j = marks.findIndex((mark, i) => i && mark >= share)
  const u = ease((share - marks[j - 1]) / (marks[j] - marks[j - 1]))
  return gaps.map((gap) => Math.max(s, start) + lerp(gap[j - 1], gap[j], u))
}
