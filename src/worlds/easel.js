import { canvas } from '../pixels.js'

export const line = '#8098dc'

/** One sheet of a world from row `from` to `rows`, painted in the game's own pixels. */
export function sheet({ width, pad, from, rows }, paint, scale = 1) {
  const left = Math.floor(-pad / scale),
    right = Math.ceil((width - pad) / scale)
  const area = { left, right, width: right - left, from: from / scale, rows: Math.ceil(rows / scale) }
  const image = canvas(area.width, area.rows - area.from),
    ctx = image.getContext('2d')
  ctx.translate(-left, -area.from)
  paint(ctx, area)
  return { image, x: left * scale, y: from, scale }
}
/** The shelf and the story share one drawing, split at the same row as the finished game. */
export function gameSheet(shape, kind, draw, scale = 1) {
  const upper = kind === 'top' || kind === 'outline'
  // Bleed one pixel under the lower sheet so fractional zoom never shows a hairline.
  const part = upper ? { from: 0, rows: shape.drawn + scale } : { from: shape.drawn }
  const paint = (ctx, area) => {
    draw(ctx, area, kind === 'outline' ? 'sketch' : kind)
    if (!upper) dusk(ctx, area, 84 / scale)
    else if (kind === 'outline') edge(ctx, area)
  }
  return sheet({ ...shape, ...part }, paint, scale)
}
export function graph(ctx, { left, right, from, rows }) {
  ctx.fillStyle = '#121a36'
  ctx.fillRect(left, from, right - left, rows - from)
  ctx.fillStyle = '#1c284f'
  for (let y = Math.ceil(from / 8) * 8; y < rows; y += 8) ctx.fillRect(left, y, right - left, 1)
  for (let x = Math.ceil(left / 8) * 8; x < right; x += 8) ctx.fillRect(x, from, 1, rows - from)
}
/** Rule the top of the drawing. */
export function edge(ctx, { left, right, from }) {
  ctx.fillStyle = line
  ctx.fillRect(left, from, right - left, 1)
}
/** Darken into the night below in flat bands. */
export function dusk(ctx, { left, right, rows }, deep = 84) {
  const bands = 7,
    tall = deep / bands
  ctx.fillStyle = '#0e142d'
  for (let i = 0; i < bands; i++) {
    ctx.globalAlpha = (i + 1) / bands
    ctx.fillRect(left, Math.round(rows - deep + i * tall), right - left, Math.ceil(tall))
  }
  ctx.globalAlpha = 1
}
/** Only the outer edge of whatever `paint` draws. */
export function outlined(width, height, paint, color = line) {
  const shape = canvas(width, height),
    ink = shape.getContext('2d')
  paint(ink)
  ink.setTransform(1, 0, 0, 1, 0, 0)
  ink.globalCompositeOperation = 'source-in'
  ink.fillStyle = color
  ink.fillRect(0, 0, width, height)
  const inside = canvas(width, height),
    cut = inside.getContext('2d')
  cut.drawImage(shape, 1, 0)
  cut.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    cut.drawImage(shape, x, y)
  ink.globalCompositeOperation = 'destination-out'
  ink.drawImage(inside, 0, 0)
  return shape
}
