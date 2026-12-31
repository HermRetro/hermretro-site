import { paintWorld, paintPlan } from './ground.js'
import { gameSheet } from '../easel.js'
import { of } from './map.js'

export { load } from './ground.js'
export function paint(shape, kind, name) {
  const drive = of(shape.phone)
  return gameSheet(shape, kind, (ctx, area, part) => {
    if (part === 'sketch') return paintPlan(ctx, area, drive)
    const size = { ...area, ...drive, clearings: shape.clearings }
    ctx.drawImage(paintWorld(name, drive.course, size), area.left, area.from)
    if (part !== 'top') return
    for (let x = area.left - (area.left % 8) - 8; x < area.right; x += 8)
      for (const y of [0, 8]) {
        ctx.fillStyle = (x + y) % 16 ? '#414863' : '#fff8e8'
        ctx.fillRect(x, y, 8, 8)
      }
  })
}
