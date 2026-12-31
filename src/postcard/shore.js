import { canvas, pixels } from '../pixels.js'
import { clamp } from '../math.js'
import { cabin, lantern, smoke } from './cabin.js'

const { round, sin, abs } = Math
const ink = '#12132c'

function forest(dot, rand, w, h, edge, right) {
  // Two stands of firs. Gaps between the branches leave the sky showing through.
  function fir(x, y, height, dark, light, side) {
    const top = y - height
    dot(dark, x, top, 2, height)
    for (let j = 1; j < 10; j++) {
      const base = top + height * (j - 0.68) * 0.088
      const span = height * (0.02 + j * 0.017) * (0.82 + rand() * 0.3)
      for (const dir of [-1, 1]) {
        const lift = rand() * 3
        for (let k = 0; k < span; k++) {
          const u = k / span
          const tip = base + height * 0.14 * u + rand() * 2 - lift
          dot(dark, x + k * dir, tip, 1, 2 + rand() * 4 + height * 0.15 * (1 - u))
          if (side === dir && rand() > 0.35) dot(light, x + k * dir, tip, 1, 1 + rand() * 2)
        }
      }
    }
  }
  for (const side of [1, -1]) {
    const end = side === 1 ? edge : w - right
    const x = (i) => (side === 1 ? i : w - i)
    for (let i = -8; i < end; i += 5 + rand() * 8) {
      const reach = clamp((end - i) / 114, 0, 1)
      fir(x(i), h, (0.12 + reach * (0.22 + rand() * 0.43)) * h, '#262445', '#57405c', side)
    }
    for (let i = -4; i < end - 15; i += 10 + rand() * 17) {
      const reach = clamp((end - i - 10) / 110, 0, 1)
      fir(x(i), h, (0.14 + reach * (0.32 + rand() * 0.58)) * h, '#151832', '#363053', side)
    }
    // The firs grow on low headlands with dusk reflected at their feet.
    for (let i = 0; i < end; i++) {
      const depth = Math.min(11, (end - i) * 0.26)
      const foot = round(h - 4 + depth + sin(i / 12))
      dot('#191932', x(i), h - 10, 1, foot - h + 11)
      dot('#544565', x(i), foot, 1, 1)
      if (i % 5 === 0) {
        dot('#252540', x(i), foot + 2, 5, 2)
        dot('#252540', x(i), foot + 6 + sin(i), 3 + rand() * 8)
      }
    }
  }
}

function bridge(ctx, start, end, y) {
  const dot = pixels(ctx)
  for (let x = start - 5; x <= end + 5; x++) {
    const u = clamp((x - start) / (end - start), 0, 1)
    const deck = y + round(6 * sin(u * Math.PI))
    const rope = deck - 23 + round(6 * sin(u * Math.PI))
    dot(ink, x, deck, 1, 6)
    dot('#894450', x, deck + 1, 1, 3)
    dot('#ffaf71', x, deck)
    if ((x - start) % 6 === 0) dot(ink, x, deck, 1, 7)
    if ((x - start) % 12 === 0) {
      dot(ink, x, rope, 2, deck - rope)
      dot('#975555', x, rope, 1, deck - rope)
    }
    dot(ink, x, rope, 1, 3)
    dot('#e68963', x, rope)
  }
  for (const x of [start, end]) {
    dot(ink, x - 3, y - 36, 6, 68)
    dot('#7e434b', x - 2, y - 35, 3, 64)
    dot('#e08658', x - 2, y - 35, 1, 52)
    dot(ink, x - 5, y - 36, 15, 4)
    dot('#ffa568', x - 4, y - 36, 14)
    dot(ink, x + 7, y - 32, 1, 5)
    lantern(ctx, x + 7, y - 24)
    for (const dy of [-22, -19, -4]) dot('#c47356', x - 3, y + dy, 6, 2)
  }
}

function meadow(dot, rand, from, to, bottom, ground, edge) {
  for (let x = from; x < to; x++) {
    const y = round(ground(x))
    const light = 0.5 + 0.5 * sin(x * 0.19)
    dot(ink, x, y, 1, bottom - y)
    dot('#302341', x, y, 1, 8 + rand() * 6 + light * 7)
    dot('#72354a', x, y, 1, 4 + rand() * 4)
    dot('#b65349', x, y, 1, 1 + rand() * 3)
    dot(rand() > 0.18 ? '#ffa85d' : '#ffda82', x, y)
    if (rand() > 0.58) dot('#713849', x, y + 8 + rand() * 10, 1 + rand() * 2)
    if (rand() < 0.36) dot('#e57a4c', x, y - rand() * 3, 1, 3)
    if (rand() > 0.91) {
      const stem = round(3 + rand() * 6)
      dot('#ffb564', x, y - stem, 1, stem)
      dot('#8a4954', x - 2, y - stem + 2, 2, 2)
      dot('#ef7960', x - 1, y - stem, 3, 2)
      dot('#ffe28e', x, y - stem - 1, 1, 2)
    }
    // Frame the bottom edge with tufts silhouetted against the lit grass.
    if (rand() < 0.33) {
      const foot = y + 16 + rand() * 12
      const size = 3 + 10 * light + 5 * rand()
      for (let i = 0; i < size; i++) {
        const dx = round(((i * i) / size) * 0.55)
        dot(ink, x - dx, foot - i, 2, 2)
        dot(ink, x + dx, foot - i * 0.8, 2, 2)
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = edge + (edge === from ? 1 : -1) * i * 3
    dot('#302341', x, ground(x) + 8, 1, 10 + rand() * 16)
  }
}

export function shore({ w, h, portrait, water, floor, fire, rand }) {
  const sheet = canvas(w, h)
  const ctx = sheet.getContext('2d')
  const dot = pixels(ctx)
  const left = fire + (portrait ? 26 : 42)
  const right = Math.min(w - 12, round(w / 2 + 170), round(w * 0.89) + (portrait ? 8 : 0))
  const deck = floor - (portrait ? 19 : 5)
  const house = cabin(rand)
  const size = portrait ? 0.65 : Math.min(1, w / 408)
  const cx = portrait ? round(w * 0.218) : round(w / 2 - Math.min(134, w * 0.295))
  const cy = portrait ? water + 7 : floor - 9
  const rise = portrait ? 30 : 54

  forest(dot, rand, w, water + 12, cx + rise + 48, right - 5)
  bridge(ctx, left, right, deck)
  meadow(
    dot,
    rand,
    right - 4,
    w,
    h,
    (x) => deck - 1 - Math.min(18, (x - right) * 0.25) + sin(x / 8),
    right - 4,
  )
  if (portrait) {
    const hill = (x) => cy + Math.max(0, x - cx - 27) * 1.5
    meadow(dot, rand, 0, cx + 70, h, hill, cx + 70)
  }
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(
    house,
    cx - round(60 * size),
    cy - round(100 * size),
    round(120 * size),
    round(100 * size),
  )
  function bank(x) {
    if (portrait) return floor - Math.max(0, x - fire - 8) * 0.97 - Math.max(0, fire - 85 - x) * 0.5
    const path = clamp((x - cx - 39) / 26, 0, 1)
    return (
      cy +
      (floor - cy) * path +
      Math.max(-30, Math.min(0, x - cx + 50) * 0.17) +
      sin(x / 11) * (abs(x - cx) > 53 ? 1 : 0) -
      Math.max(0, x - fire - 22) * 0.21
    )
  }
  meadow(dot, rand, 0, left + 3, h, bank, left + 3)
  return (pen, time) => {
    pen.drawImage(sheet, 0, 0)
    smoke(pen, cx + round(31 * size), cy - round(97 * size), time)
  }
}
