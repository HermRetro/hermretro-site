import { canvas } from '../pixels.js'

/** Paint either the shelf or the scenery below it, in the world's own pixels. */
export function gameSheet(shape, kind, paint, { scale = 1, depth = 84 } = {}) {
  const { width, pad, drawn } = shape
  const upper = kind === 'top'
  // Bleed one pixel under the lower sheet so fractional zoom never shows a hairline.
  const from = upper ? 0 : drawn / scale
  const rows = upper ? drawn / scale + 1 : Math.ceil(shape.rows / scale)
  const left = Math.floor(-pad / scale),
    right = Math.ceil((width - pad) / scale)
  const area = { left, right, width: right - left, from, rows }
  const image = canvas(area.width, rows - from),
    ctx = image.getContext('2d')
  ctx.translate(-left, -from)
  paint(ctx, area)
  if (!upper) dusk(ctx, area, depth / scale)
  return { image, x: left * scale, y: from * scale, scale }
}
/** Darken into the night below in flat bands. */
function dusk(ctx, { left, right, rows }, deep) {
  const bands = 7,
    tall = deep / bands
  ctx.fillStyle = '#0e142d'
  for (let i = 0; i < bands; i++) {
    ctx.globalAlpha = (i + 1) / bands
    ctx.fillRect(left, Math.round(rows - deep + i * tall), right - left, Math.ceil(tall))
  }
  ctx.globalAlpha = 1
}
