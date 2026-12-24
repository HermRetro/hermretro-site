import { canvas } from '../pixels.js'
import { mod } from './tools.js'

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// How far along and across the road every pixel near it lies.
function trace(course, { left, width, from, rows }, mark) {
  const { radius, half } = course
  const reach = half + 2
  for (const { x, y, heading, length, bend, from: along } of course.parts) {
    const end = { x: x + Math.sin(heading) * length, y: y - Math.cos(heading) * length }
    const hub = { x: x + bend * radius * Math.cos(heading), y: y + bend * radius * Math.sin(heading) }
    const box = bend
      ? [hub.x - radius - reach, hub.y - radius - reach, hub.x + radius + reach, hub.y + radius + reach]
      : [Math.min(x, end.x) - reach, Math.min(y, end.y), Math.max(x, end.x) + reach, Math.max(y, end.y)]
    if (!bend && Math.abs(Math.sin(heading)) > 0.5) {
      box[0] += reach
      box[2] -= reach
      box[1] -= reach
      box[3] += reach
    }
    const start = Math.atan2(y - hub.y, x - hub.x)
    for (
      let py = Math.max(from, Math.round(box[1] - course.top));
      py < Math.min(rows, box[3] - course.top);
      py++
    )
      for (let px = Math.max(left, Math.round(box[0])); px < Math.min(left + width, box[2]); px++) {
        const cx = px + 0.5,
          cy = py + course.top + 0.5
        let s, across
        if (bend) {
          across = Math.sqrt((cx - hub.x) ** 2 + (cy - hub.y) ** 2) - radius
          if (Math.abs(across) >= reach) continue
          const turned = mod(bend * (Math.atan2(cy - hub.y, cx - hub.x) - start), 2 * Math.PI)
          if (turned > length / radius) continue
          s = turned * radius
        } else {
          s = (cx - x) * Math.sin(heading) - (cy - y) * Math.cos(heading)
          across = (cx - x) * Math.cos(heading) + (cy - y) * Math.sin(heading)
        }
        if (Math.abs(across) < reach) mark(px, py, along + s, across, bend)
      }
  }
}
/** Colour every pixel on or beside the road, by its place along and across it. */
export function overlay(ctx, course, area, color) {
  const { left, width, from, rows } = area
  const image = ctx.createImageData(width, rows - from)
  trace(course, area, (x, y, s, across, bend) => {
    const ink = color(x, y, s, across, bend)
    if (!ink) return
    const i = 4 * ((y - from) * width + x - left)
    image.data.set(ink, i)
    image.data[i + 3] = 255
  })
  const road = canvas(width, rows - from)
  road.getContext('2d').putImageData(image, 0, 0)
  ctx.drawImage(road, left, from)
}
