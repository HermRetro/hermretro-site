import { canvas, pixels } from '../pixels.js'
import { glow } from './lake.js'

const ink = '#18162e'
const plum = '#41243d'
const amber = '#ffaf58'

export function lantern(ctx, x, y) {
  const dot = pixels(ctx)
  dot(ink, x - 3, y - 4, 7, 9)
  dot('#9e5360', x - 2, y - 5, 5)
  dot('#e57038', x - 2, y - 3, 5, 6)
  dot('#fff6a0', x - 1, y - 2, 3, 4)
  dot('#e69155', x - 2, y + 3, 5)
  glow(ctx, x, y, 14, '#ff892a80')
}

// Draw the cabin in its own grid so the portrait view can set it farther back.
export function cabin(rand) {
  const house = canvas(120, 100)
  const ctx = house.getContext('2d')
  const dot = pixels(ctx)
  function window(x, y, w, h) {
    dot(ink, x - 3, y - 3, w + 6, h + 6)
    dot('#bd694c', x - 1, y - 1, w + 2, h + 2)
    dot('#ff9139', x, y, w, h)
    dot('#ffcc63', x + 1, y + 1, w - 2, h - 2)
    dot('#fff197', x + 2, y + 5, w - 4, h - 6)
    dot('#923c31', x, y + h / 2, w)
    dot('#773336', x + w / 2 - 1, y, 2, h)
    dot(ink, x - 4, y + h + 1, w + 8, 3)
    dot('#f2a15a', x - 3, y + h + 1, w + 6)
    glow(ctx, x + w / 2, y + h / 2, w * 1.5, '#ff8f2f50')
  }
  // Foundation, log courses and the ends of the intersecting timbers.
  dot(ink, 13, 48, 94, 52)
  for (let y = 52; y < 94; y += 6) {
    dot('#6c3340', 11, y, 98, 5)
    dot('#9c4e46', 12, y, 96)
    for (let i = 0; i < 6; i++) dot('#814044', 14 + rand() * 83, y + 2, 2 + rand() * 7)
    for (const x of [12, 104]) {
      dot(plum, x, y, 4, 5)
      dot('#d3704d', x + 1, y + 1, 3, 2)
    }
  }
  for (const x of [19, 96]) {
    dot(ink, x, 53, 5, 44)
    dot('#924447', x + 3, 55, 2, 39)
  }
  window(29, 65, 14, 17)
  window(77, 65, 14, 17)

  dot(ink, 49, 60, 22, 37)
  dot('#b35c40', 51, 62, 18, 32)
  for (let i = 0; i < 5; i++) dot(i % 2 ? '#61303b' : plum, 53 + i * 3, 64, 3, 30)
  dot(amber, 64, 81, 2, 2)
  for (let i = 0; i < 2; i++) {
    dot(plum, 47 - i * 2, 94 + i * 3, 26 + i * 4, 3)
    dot('#e98652', 47 - i * 2, 94 + i * 3, 26 + i * 4)
  }

  // Brick chimney behind the slates.
  dot(ink, 84, 7, 14, 35)
  for (let y = 8; y < 38; y += 4) {
    dot('#744053', 86, y, 10, 3)
    dot('#ca6853', 95, y, 2, 3)
    dot(plum, y % 8 ? 89 : 92, y, 1, 3)
  }
  dot(ink, 82, 3, 18, 7)
  dot('#c76d5e', 83, 4, 16, 2)
  dot('#ffb774', 96, 4, 3, 2)
  // Stagger the roof tiles. The eaves on the right catch the sunset.
  for (let y = 0; y < 40; y++) {
    const dx = Math.floor(y * 1.37)
    dot(ink, 5 + 53 - dx, y + 15, dx * 2 + 5, 6)
    dot(y % 6 ? '#7e3349' : plum, 60 - dx, y + 15, dx * 2 + 1)
    dot(y % 6 ? '#ac4544' : '#5a2a42', 60, y + 15, dx)
    if (y % 6 === 1)
      for (let x = 61 - dx; x < 60 + dx; x += 8) {
        dot(x > 60 ? '#e07350' : '#b74d4d', x, y + 15, 6)
        dot('#713046', x, y + 15, 1, 4)
      }
  }
  dot('#2e2138', 7, 55, 106, 4)
  dot('#c9684c', 7, 55, 106)
  for (let y = 0; y <= 40; y++) {
    const dx = Math.round(y * 1.37)
    for (const side of [-1, 1]) {
      const x = 60 + dx * side
      dot(ink, x - 4, y + 12, 9, 5)
      dot(side < 0 ? '#b64945' : '#d56646', x - 2, y + 12, 5, 3)
      dot(side < 0 ? '#ec8155' : '#ffcb78', x, y + 12, 3)
    }
  }
  window(55, 35, 10, 11)
  lantern(ctx, 60, 56)
  return house
}

export function smoke(ctx, x, y, time) {
  const dot = pixels(ctx)
  for (let i = 0; i < 12; i++) {
    const t = (time * 0.17 + i / 12) % 1
    const drift = 24 * t * t + Math.sin(12 * t - time * 0.7) * (1 + 5 * t)
    const size = 3 + Math.floor(t * 7)
    ctx.globalAlpha = (1 - t) * 0.41
    dot('#e2a499', x + drift - size / 2, y - t * 46 - 3, size, 3)
    dot('#ffcf9e', x + drift - size / 2 + 1, y - t * 46 - 4, size - 2)
  }
  ctx.globalAlpha = 1
}
