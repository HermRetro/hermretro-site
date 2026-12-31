import { clamp } from '../math.js'
import { canvas } from '../pixels.js'
import { motion } from '../shared.js'
import { chance } from './tools.js'

// Scale this timeline to each transition. The wave travels for 810 ticks, with
// 137 of jitter between tiles and a short hold at each end.
const span = 1089
// From the centre of an 8×8 tile, the drawing, rim and opening grow one pixel
// every nine ticks. The opening reaches the last pixel at tick 103.
const cleared = 103
/** @type {[number, string][]} */
const rim = [
  [49, '#fffad8'],
  [54, '#ffd484'],
  [61, '#f27f41'],
  [71, null],
]
const radius = (age) => clamp(Math.round(age / 9), 0, 4)

function openTile(ctx, x, y, age, sketch, pad) {
  if (age >= cleared) return ctx.clearRect(x - 4, y - 4, 8, 8)
  const r = radius(age)
  if (!r) return
  if (sketch?.canvas) {
    const { canvas, scale, x: left, y: top } = sketch
    ctx.drawImage(
      canvas,
      (x - r - pad - left) / scale,
      (y - r - top) / scale,
      (2 * r) / scale,
      (2 * r) / scale,
      x - r,
      y - r,
      2 * r,
      2 * r,
    )
  } else {
    ctx.fillStyle = '#121a36'
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (const [start, color] of rim) {
    const size = radius(age - start)
    if (!size) break
    if (!color) ctx.clearRect(x - size, y - size, 2 * size, 2 * size)
    else {
      ctx.fillStyle = color
      ctx.fillRect(x - size, y - size, 2 * size, 2 * size)
    }
  }
  if (age > 29 && age < 90 && chance(y, x) < 0.16) {
    const arm = age > 45 && age < 72 ? 3 : 1
    ctx.fillStyle = '#fffad8'
    ctx.fillRect(x - arm, y, 2 * arm + 1, 1)
    ctx.fillRect(x, y - arm, 1, 2 * arm + 1)
  }
}

let burst
export const bursting = () => !!burst
export function finish() {
  burst?.ctx.canvas.remove()
  burst = null
}

/** Keep the old picture over the new sheets, punching holes in it as the wave passes. */
export function start(host, previous, duration, { from, layout, sketch }) {
  const { top, unit, pad, width, rows } = previous[0].shape
  const pixel = layout.zoom * unit
  const box = host.getBoundingClientRect()
  const viewTop = (-box.top / layout.zoom - top) / unit
  const first = Math.max(0, viewTop)
  const last = Math.min(rows, viewTop + layout.sceneHeight / unit)
  if (first >= last) return finish()
  const source = from.getBoundingClientRect()
  const cx = (source.left + source.width / 2 - box.left) / pixel + pad
  const cy = clamp(((source.top + source.height / 2 - box.top) / layout.zoom - top) / unit, first, last)
  const far = Math.hypot(Math.max(cx, width - cx), Math.max(cy - first, last - cy))
  const delay = (x, y) =>
    15 +
    810 * Math.min(1, Math.hypot(x - cx, y - cy) / far) +
    137 * chance((x - 4) / 8 + 6, (y - 4) / 8 + 13)

  // A second pick can interrupt a wave. Fill just its holes to keep the exact frame on screen.
  const layer = burst?.ctx.canvas ?? canvas(width, rows)
  const ctx = layer.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.globalCompositeOperation = 'destination-over'
  for (const { canvas, scale, x, y } of previous)
    ctx.drawImage(canvas, x + pad, y, canvas.width * scale, canvas.height * scale)
  ctx.globalCompositeOperation = 'source-over'
  Object.assign(layer.style, {
    left: -pad * unit + 'px',
    top: top + 'px',
    width: width * unit + 'px',
    height: rows * unit + 'px',
  })
  host.append(layer)
  burst = { ctx, delay, sketch, duration, lines: [], shape: previous[0].shape }
}

/** Use the page clock so a dialog or a hidden tab pauses the burst along with the game. */
export function advance(time, view) {
  if (!burst) return
  const { ctx, delay, sketch, duration, lines, shape } = burst
  burst.start ??= time
  const progress = ((time - burst.start) * 1000) / duration
  if (motion.matches || progress >= 1) return finish()
  const { top, unit, width, rows, drawn, pad } = shape
  const first = Math.max(0, Math.floor((view.top - top) / unit / 8) * 8 - 8)
  const last = Math.min(rows, (view.bottom - top) / unit + 8)
  const now = progress * span
  // Only visit visible rows. A newly scrolled-in row catches up in a single frame.
  for (let y = first; y < last; y += 8) {
    const line = (lines[y] ??= { last: 0, starts: [] })
    for (let x = 0; x < width; x += 8) {
      const at = (line.starts[x / 8] ??= delay(x + 4, y + 4))
      if (now < at || line.last >= at + cleared) continue
      openTile(ctx, x + 4, y + 4, now - at, sketch[y < drawn ? 0 : 1], pad)
    }
    line.last = now
  }
}
