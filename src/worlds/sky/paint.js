import where from '../sheets.json'
import pieces from '../../../assets/worlds/sky.png?no-inline'
import { dusk, edge, graph, line, sheet } from '../easel.js'
import { chance, picture, stamper } from '../tools.js'
import { of } from './map.js'

let put, stamp, size
export const load = async () => ({ put, stamp, size } = stamper(await picture(pieces), where.sky))

const colors = { day: '#78b8f0', dusk: '#9890d8', storm: '#504878' }
// Clouds drift off the grid in loose rows, and never two alike side by side.
function clouds(ctx, name, { left, right, from, rows }) {
  for (let y = 0, i = 0; y < rows; y += 25, i++) {
    if (y + 40 < from) continue
    for (let x = left - 40 + chance(i, 5) * 80; x < right; x += 74 + chance(x, y) * 70)
      put(ctx, name + Math.floor(chance(x + 3, y) * 4), x, y + chance(y, x) * 12)
  }
}
function air(ctx, name, area) {
  const { left, right, width, from, rows } = area
  ctx.fillStyle = colors[name]
  ctx.fillRect(left, from, width, rows - from)
  clouds(ctx, name, area)
  if (name !== 'storm') return
  ctx.fillStyle = '#383058'
  for (let i = 0; i < (rows - from) * 1.4; i++)
    ctx.fillRect(left + chance(i, 1) * (right - left), from + chance(1, i) * (rows - from), 1, 3)
}
function plan(ctx, area, { top, unit, clearings }, { scale, path, foes, boss }) {
  const { left, right, from, rows } = area
  graph(ctx, area)
  const boxes = clearings.map((box) => box.map((n) => n / scale))
  ctx.globalAlpha = 0.5
  for (let y = 8, i = 0; y < rows; y += 44, i++)
    for (let x = left + chance(i, 2) * 70; x < right; x += 84 + chance(x, y) * 60) {
      const piece = Math.floor(chance(x + 3, y) * 4)
      const [w, h] = size('day' + piece),
        up = y + top / unit / scale
      if (y + h > from && !boxes.some(([l, t, r, b]) => x + w > l && x < r && up + h > t && up < b))
        put(ctx, `day${piece}Plan`, x, y)
    }
  ctx.globalAlpha = 1
  const at = (x, y) => [x / scale, (y - top / unit) / scale]
  ctx.fillStyle = line
  for (let s = 0; s < path.length; s += 5 * scale) {
    const spot = path.at(s),
      [x, y] = at(spot.x, spot.y)
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1)
  }
  for (const foe of foes) stamp(ctx, foe.kind + 'Plan', ...at(foe.x, foe.at), { wide: 16 })
  stamp(ctx, 'bossPlan', ...at(boss.x, boss.y), { wide: 32, scale: 2 })
  edge(ctx, area)
}
export function paint(shape, kind, name) {
  const sky = of(shape.phone),
    { scale } = sky
  const part = kind === 'top' ? { from: 0, rows: shape.drawn } : { from: shape.drawn, rows: shape.rows }
  const draw = (ctx, area) => {
    if (kind === 'sketch') plan(ctx, area, shape, sky)
    else air(ctx, name, area)
    if (kind !== 'top') return dusk(ctx, area, 84 / scale)
    ctx.clearRect(area.left, 0, area.width, 14)
    // Every other bank is mirrored, so their edges meet.
    for (let x = Math.floor(area.left / 320) * 320; x < area.right; x += 320) {
      put(ctx, 'dayBank', x, 0)
      ctx.save()
      ctx.translate(x + 320, 0)
      ctx.scale(-1, 1)
      put(ctx, 'dayBank', 0, 0)
      ctx.restore()
    }
  }
  return sheet({ ...shape, ...part }, draw, scale)
}
