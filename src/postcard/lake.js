import { canvas, pixels } from '../pixels.js'
import { brushes } from '../scene/brushes.js'
import { themes } from '../scene/palette.js'

const { sin, round } = Math

export function glow(ctx, x, y, r, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = light
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function star(dot, x, y, size) {
  dot('#ffd795', x - size, y, 2 * size + 1)
  if (size) dot('#fff9d6', x, y - size - 1, 1, 2 * size + 3)
}

export function lake({ w, h, water, portrait, short, rand }) {
  const sky = canvas(w, h)
  const ctx = sky.getContext('2d')
  const dot = pixels(ctx)
  const { bands, ridge } = brushes(dot, rand, 0, w)
  const { sun, sky: colors } = themes[0]
  const sx = round(w / 2 + Math.min(w * 0.26, short ? 122 : 111))
  const r = round(Math.min(short ? 29 : portrait ? 32 : 37, w * 0.133))
  const sy = water - r - 9
  const stars = []
  bands(0, water, [...colors.slice(0, 3), '#37335e', ...colors.slice(3), '#ffca87'])
  for (let i = 0; i < (w * water) / 260; i++) {
    const x = rand() * w,
      y = rand() * water * 0.75
    if (Math.hypot(x - sx, y - sy) < r + 2) continue
    if (Math.abs(w / 2 - x) < 70 && y > 15 && y < water * 0.6) continue
    if (i % 8 === 0) stars.push([x, y, rand() * 6])
    else dot(i % 5 ? '#847da0' : '#ffe4b2', x, y)
  }

  glow(ctx, sx, sy, r * 2.8, '#ff945353')
  for (let y = -r; y <= r; y++) {
    const dx = round(Math.sqrt(r * r - y * y))
    dot(y < 0 ? '#ffe59e' : y < r * 0.5 ? sun : '#ffbc78', sx - dx, sy + y, 2 * dx + 1)
  }
  // Narrow cloud banks pick up the last sunlight along their lower edges.
  for (let i = 0; i < w / 18; i++) {
    const x = rand() * w,
      y = sy - 43 + rand() * 61
    if (Math.abs(x - sx + 18) < r + 18) continue
    const n = 8 + rand() * 36
    const shade = y < sy - 15 ? '#a4647d' : '#da7e76'
    dot(shade, x, y, n, 2)
    dot(shade, x + n / 4, y - 2, n / 2, 2)
    dot(y < sy - 15 ? '#dc847e' : '#ffb47f', x + 4, y + 2, n)
  }
  for (let i = 0; i < 9; i++) {
    const x = sx - r + sin(i * 5) * r * 0.64
    dot(i < 3 ? '#e78a74' : '#fa9d71', x, sy + 1 + i * 3, r * (0.6 + rand() * 1.4))
  }

  ctx.translate(0, water)
  ridge(33, 17, '#ac6878', { rim: '#ffaf7d' })
  ridge(24, 23, '#654f76', { rim: '#c27a7c' })
  ridge(14, 15, '#39385b', { trees: 5 })
  ctx.translate(0, -water)
  dot('#303155', 0, water, w, h - water)
  dot('#be787e', 0, water, w)
  for (let i = 0; i < w * 1.6; i++)
    dot(i % 3 ? '#464069' : '#776082', rand() * w, water + rand() * (h - water), 2 + rand() * 10)

  const waves = Array.from({ length: 148 }, (_, i) => {
    const depth = rand()
    return {
      x: sx + (rand() - 0.5) * r * (1.8 - depth),
      y: water + 1 + depth * (h - water),
      size: 2 + rand() * 16,
      color: ['#ec907b', '#ffcd88', '#af6b79', '#80577a'][i % 4],
    }
  })

  return (pen, time) => {
    pen.drawImage(sky, 0, 0)
    const paint = pixels(pen)
    for (const [x, y, phase] of stars) {
      const shine = sin(time * 1.7 + phase)
      pen.globalAlpha = 0.65 + 0.35 * shine
      star(paint, x, y, shine > 0.86 ? 1 : 0)
    }
    pen.globalAlpha = 1
    // Only cross the open sky, with a long pause between streaks.
    const age = (time + 11) % 19
    if (age < 1.2) {
      for (let i = 0; i < 25; i++) {
        const t = age - i / 130
        if (t < 0 || t > 1) continue
        pen.globalAlpha = sin(t * Math.PI) * (1 - i / 25)
        star(paint, w * 0.9 - t * Math.min(w / 4, 110), 6 + t * 42, i ? 0 : 1)
      }
      pen.globalAlpha = 1
    }
    for (const { x, y, size, color } of waves) {
      const sway = sin(y + time * 1.5) + sin(x + time * 1.2)
      paint(color, x + sway * 1.5 - size / 2, y, size + sway)
    }
  }
}
