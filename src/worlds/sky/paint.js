import where from '../sheets.json'
import pieces from '../../../assets/worlds/sky.png?no-inline'
import { gameSheet } from '../easel.js'
import { chance, picture, stamper } from '../tools.js'
import { of } from './map.js'

let put
export const load = async () => ({ put } = stamper(await picture(pieces), where.sky))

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
export function paint(shape, kind, name) {
  const { scale } = of(shape.phone)
  const draw = (ctx, area) => {
    air(ctx, name, area)
    if (kind !== 'top') return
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
  return gameSheet(shape, kind, draw, { scale })
}
