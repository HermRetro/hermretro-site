import { paintWorld, paintPlan } from './ground.js'
import { dusk, edge, sheet } from '../easel.js'
import { of } from './map.js'

export { load } from './ground.js'
export function paint(shape, kind, name) {
  const drive = of(shape.phone)
  const part = kind === 'top' ? { from: 0, rows: shape.drawn } : { from: shape.drawn, rows: shape.rows }
  const size = { left: -shape.pad, width: shape.width, clearings: shape.clearings, ...drive, ...part }
  return sheet({ ...shape, ...part }, (ctx, area) => {
    const image =
      kind === 'sketch' ? paintPlan(drive.course, size) : paintWorld(name, drive.course, size)
    ctx.drawImage(image, area.left, area.from)
    if (kind === 'sketch') edge(ctx, area)
    if (kind !== 'top') return dusk(ctx, area)
    for (let x = area.left - (area.left % 8) - 8; x < area.right; x += 8)
      for (const y of [0, 8]) {
        ctx.fillStyle = (x + y) % 16 ? '#414863' : '#fff8e8'
        ctx.fillRect(x, y, 8, 8)
      }
  })
}
