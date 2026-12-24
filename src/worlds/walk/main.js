import { lerp } from '../../math.js'
import { pixels } from '../../pixels.js'
import { tint } from '../../scene/palette.js'
import { cameos } from '../../scene/cameos.js'
import { say } from '../typeface.js'
import { feet } from './map.js'
import evening from '../../../assets/worlds/evening.png'
import moon from '../../../assets/worlds/moon.png'
import rose from '../../../assets/worlds/rose.png'

// The page as it was: she walks, and the land around her is what gets built.
export const looks = [
  ['Sunset', evening],
  ['Moonlight', moon],
  ['Rose', rose],
]
export const usual = 0
export const load = async () => {}
export const copy = (look) => ({
  idea: 'A platformer that runs down the page',
  questions: [
    ['Who do you play?', 'Nous Girl.'],
    ['What does she collect?', 'Coins.'],
  ],
  build: [
    'Draw the hills and the town',
    'Set out ledges and coins',
    'Write the music',
    'Compile the ROM',
  ],
  change: look === 1 ? 'Bring back the sunset' : 'Make it night',
})
export { sheets, stops } from './map.js'

const shades = [0, 1, 2].map(tint)
export function draw(pen, { time, reach, phone, built, changed, still, layout, ...world }) {
  const { coins, view, notes, look } = world
  const { unit } = layout
  const rect = pixels(pen, unit)
  const seen = (y) => y > view.top - 40 && y < view.bottom + 40
  const lit = { top: 1, first: built(Infinity) - changed(), second: changed() }
  for (const [layer, light] of Object.entries(lit)) {
    const painted = light && notes(layer)
    if (!painted) continue
    for (const [x, y, k, big] of painted.stars) {
      if (!seen(y)) continue
      const a = 0.65 + 0.35 * Math.sin(time * (0.8 + k * 0.19) + k)
      pen.globalAlpha = a * light
      rect('#ffe6b5', x, y)
      if (big && a > 0.74) {
        rect('#fff0c4', x - 2 * unit, y, 5 * unit)
        rect('#fff0c4', x, y - 2 * unit, unit, 5 * unit)
      }
    }
    for (const { x, y, w, h, k } of painted.lamps) {
      if (!seen(y)) continue
      pen.globalAlpha = (0.12 + 0.07 * Math.sin(time * 2 + k)) * light
      rect('#ffb660', x - 2 * unit, y - 2 * unit, w + 4 * unit, h + 4 * unit)
    }
  }
  const foot = feet[phone ? 'phone' : 'desktop']
  const visible = (y) => y > view.top - 160 && y < view.bottom + 160 && built(y) === 1
  const land = {
    track: foot.hills - 3 * unit,
    road: foot.town + unit,
    hive: lerp(foot.grove, foot.town, 0.33),
    shade: shades[look],
  }
  cameos(pen, time, still, visible, layout, land)
  pen.globalAlpha = 1
  return {
    shown: reach.questions > 0.8,
    got: coins.filter((coin) => coin.got).length,
    all: coins.length,
  }
}
export function hud(ctx, { got, all }) {
  ctx.fillStyle = '#10152c'
  ctx.fillRect(0, 0, 160, 16)
  const two = (n) => String(n).padStart(2, '0')
  say(ctx, 'COINS', 24, 4, '#ffd638')
  say(ctx, `${two(got)}/${two(all)}`, 96, 4, '#fff8e0')
}
export const screen = null
