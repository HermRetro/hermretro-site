import { pixels, sprite } from '../pixels.js'
import { glow } from './lake.js'

const { round, sin, cos } = Math
const ink = '#161328'
const cream = '#fff4d6'

const fur = {
  K: ink,
  B: '#823546',
  R: '#c94a2e',
  O: '#f47a35',
  G: '#ffb54f',
  W: '#ffdda0',
  C: cream,
}
const curled = [
  '..................G.........G...',
  '.................GOO.......OG...',
  '................GGKROGGGGGOOG...',
  '...........GGGGGORKKOOOOORKOG...',
  '........GGOOOOOOORKOOOOOOOKOG...',
  '......GOOOOOOOOOROOOOOOOOGGOG...',
  '.....GOOOORRRRRROOGGOOOOGOOOG...',
  '....GOOORRRRRRROOOOOOOOOGOOOOO..',
  '...GORRRRRRRRROWWOKKKOOOOKKKOWW.',
  '..GORRRRRBBBBRWWWWWWWOOWWWWWWWW.',
  '..ORRROOOOOOOORWWWWWWKKWWWWWWR..',
  '.GOROGGGGGGGOOOORWWWWWWWWWWRR...',
  '.GOROOOOOOOOOGGOOORRRRRRRRWWW...',
  '.GOOOOOORRROOOOOOOOGGWWWWWWCCW..',
  '..RORRRRRRRRRRRROOOOOOWOWWCCCWW.',
  '...BRRRRRBBBBRRRRRROOOWWWWWWW...',
  '.....BBBBBBBBBBBBBBBBBBBBB......',
]
const fox = sprite(curled, fur, ink)
// Her companion breathes beneath its tail. Keep the muzzle and paws still.
const dozing = sprite(
  curled.map((row, y) => (y < 4 || y > 9 ? row : curled[y + 1].slice(0, 15) + row.slice(15))),
  fur,
  ink,
)

function flame(ctx, x, y, time) {
  const dot = pixels(ctx)
  const beat = sin(6 * time) + sin(11 * time + 3)
  glow(ctx, x, y - 8, 41 + 2 * beat, '#ff661764')
  glow(ctx, x, y - 5, 22 + beat, '#ff941989')
  // Tongues of flame bend farther downwind as they narrow at the tip.
  const tongues = (offset, height, radius, phase, color) => {
    const n = round(height + 2 * sin(7 * time + phase) + beat)
    for (let i = 0; i < n; i++) {
      const t = i / n
      const dx = sin(t * 8 - 5 * time + phase) * t * 3 + t
      const width = round(radius * (1 - t) * (1 + sin(t * 5) * 0.45))
      dot(color, x + offset + dx - width, y - 4 - i, 2 * width + 1)
    }
  }
  tongues(0, 21, 5, 0, '#ff6922')
  tongues(-5, 13, 3, 1, '#ff9020')
  tongues(5, 11, 3, 4, '#ff9020')
  tongues(0, 16, 5, 0.3, '#ffb823')
  tongues(-1, 11, 3, 2, '#fff699')
  for (let i = 0; i < 9; i++) {
    const t = (time * (0.38 + i * 0.022) + i * 0.44) % 1
    const drift = 6 * sin(i * 3 + t * 5) + 10 * t * t
    ctx.globalAlpha = sin(t * Math.PI)
    dot(i % 2 ? '#ff8e35' : '#ffee87', x + drift, y - 13 - t * 29, 1, i % 3 ? 1 : 2)
  }
  ctx.globalAlpha = 1
  for (const side of [-1, 1]) {
    for (let i = -9; i <= 9; i++) {
      const v = y - 4 + round(side * i * 0.24)
      dot(ink, x + i, v, 1, 4)
      dot(i % 6 ? '#a54730' : '#7c3240', x + i, v, 1, 2)
      dot('#ff9b42', x + i, v)
    }
    for (const j of [0, 1, 2]) {
      const k = x + side * (4 + 4 * j)
      dot(ink, k - 2, y - 1 - j, 5, 3)
      dot('#87515a', k - 1, y - 1 - j, 3)
    }
  }
}

export function camp({ fire, floor, w, portrait, rand }, girl) {
  const { x, unit, seat } = girl
  const y = floor
  const flies = Array.from({ length: 12 }, () => [rand() * w, y - rand() * 45, rand() * 6])
  return (ctx, time) => {
    const dot = pixels(ctx)
    const visit = time % 16
    const end = x + round(11 * unit)
    dot(ink, x - 17, seat, end - x + 18, y - seat + 1)
    dot('#974543', x - 16, seat + 1, end - x + 16, y - seat - 2)
    dot('#f79c53', x - 16, seat, end - x + 16)
    dot('#dc7251', end - 4, seat + 1, 4, y - seat - 2)
    dot('#713a41', end - 3, seat + 2, 2, y - seat - 4)
    girl.draw(time)
    const breath = sin(time * 2.3) > 0.24
    ctx.drawImage(breath ? dozing : fox, x - 32 - round(unit * 16), y - 16)
    flame(ctx, fire, y, time)

    function fly(u, v, brightness) {
      ctx.globalAlpha = brightness
      glow(ctx, u, v, 6, '#ffd83586')
      dot('#fffaa2', u, v)
      ctx.globalAlpha = 1
    }
    for (const [u, v, phase] of flies) {
      const strength = sin(time * 1.8 + phase)
      if (strength > 0) fly(u + 8 * cos(time + phase), v + 3 * sin(2 * time + phase), strength)
    }
    if (visit < 9) {
      const t = visit - 5
      const u = x + 32 * unit + 2.6 * t * t + 3 * sin(visit * 3)
      const v = y - 55 * unit + 4 * cos(visit * 3) - t * (portrait ? 4 : 6)
      fly(u, v, Math.min(1, visit, 9 - visit))
    }
  }
}
