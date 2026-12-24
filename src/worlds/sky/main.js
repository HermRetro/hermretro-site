import where from '../sheets.json'
import sheet from '../../../assets/worlds/sky.png?no-inline'
import stage from '../../../assets/worlds/stage.png?no-inline'
import day from '../../../assets/worlds/day.png'
import sunset from '../../../assets/worlds/dusk.png'
import storm from '../../../assets/worlds/storm.png'
import { clamp, lerp } from '../../math.js'
import { part, picture, stamper } from '../tools.js'
import { of } from './map.js'

export const looks = [
  ['Day', day],
  ['Dusk', sunset],
  ['Storm', storm],
]
export const usual = 0
export const aboard = 6
export const copy = () => ({
  idea: 'A little bird against the storm clouds',
  questions: [
    ['What does it fire?', 'Seeds.'],
    ['How many lives?', 'Five.'],
  ],
  build: ['Paint the sky', 'Add clouds and bees', 'Write the music', 'Compile the ROM'],
  change: 'Add a giant thundercloud boss',
})
export { sheets, stops } from './map.js'
let scene, put, stamp
export async function load() {
  const [pieces, backdrop] = await Promise.all([picture(sheet), picture(stage)])
  scene = backdrop
  ;({ put, stamp } = stamper(pieces, where.sky))
}

const wobble = (kind, i, time) =>
  kind === 'bee'
    ? [Math.sin(time * 2.4 + i) * 9, Math.cos(time * 3.1 + i) * 3]
    : [Math.sin(time * 0.9 + i * 2) * 5, 0]
function burst(pen, x, y, age, scale, reach) {
  if (age > 0.4) return
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4,
      far = (4 + age * reach) * scale
    pen.fillStyle = i % 2 ? '#fff8b0' : '#f8c820'
    const dot = (age < 0.2 ? 3 : 2) * scale
    pen.fillRect(
      Math.round(x + Math.cos(turn) * far - dot / 2),
      Math.round(y + Math.sin(turn) * far - dot / 2),
      dot,
      dot,
    )
  }
}
export function draw(pen, { s, reach, time, phone, walk, built, changed, still, place }) {
  const { path, unit, scale, foes, boss, idea } = of(phone)
  const bird = path.at(s),
    flap = still ? 0 : Math.floor(time * 9) % 2
  const near = 24 * scale
  let target = null
  const pop = (foe, x, y, wide) => {
    if (s < foe.s - near) return (foe.popped = null)
    foe.popped ??= time
    if (!still) burst(pen, x, y, time - foe.popped, scale, wide)
  }
  for (const foe of foes) {
    const [dx, dy] = still ? [0, 0] : wobble(foe.kind, foe.i, time)
    let x = foe.x + dx * scale,
      y = foe.at + dy * scale
    const order = idea.indexOf(foe)
    pen.globalAlpha = order < 0 ? built(foe.y) : 1
    if (order < 0 ? !built(foe.y) : reach.idea <= 0.4) continue
    if (order >= 0) {
      const fall = part(part(reach.idea, 0.45, 0.96) * 3 - order, 0, 0.8)
      if (!fall) continue
      y -= Math.round((1 - fall * fall) * 70) * scale
    }
    pop(foe, x, y, 34)
    if (foe.popped !== null) continue
    if (foe.s - s < 100 * scale && (!target || foe.s < target.s)) target = { x, y, s: foe.s }
    stamp(pen, foe.kind, x, y, { frame: Math.floor(time * 5 + foe.i) % 2, wide: 16, scale })
  }
  let score = 10 * foes.filter((foe) => foe.popped !== null).length
  pen.globalAlpha = changed()
  if (changed()) {
    const y = boss.y + (still ? 0 : Math.sin(time * 1.6) * 3 * scale)
    pop(boss, boss.x, y, 150)
    const fight = boss.s - s < 190 * scale
    if (boss.popped === null) {
      const hurt = fight && !still && Math.floor(time * 7) % 4 === 0
      if (!hurt) stamp(pen, 'boss', boss.x, y, { frame: fight ? 1 : 0, wide: 32, scale: 2 * scale })
      if (fight) {
        target = { x: boss.x, y, s: boss.s }
        for (let i = 0; i < 3 && !still; i++) {
          const u = (time * 0.9 + i / 3) % 1,
            aim = [bird.x - 34 * scale + i * 30 * scale, bird.y - 60 * scale]
          stamp(pen, 'bolt', lerp(boss.x, aim[0], u), lerp(y, aim[1], u), {
            ...{ frame: Math.floor(time * 10) % 2, wide: 8, scale },
          })
        }
      }
    } else score += 160
  }
  pen.globalAlpha = 1
  if (target && !still && (walk || target.s === boss.s))
    for (let i = 0; i < 3; i++) {
      const u = (time * 2.6 + i / 3) % 1
      if (u > 0.08) stamp(pen, 'seed', lerp(bird.x, target.x, u), lerp(bird.y, target.y, u), { scale })
    }
  const facing = walk < 0 ? 'birdUp' : 'birdDown'
  place(bird.x, bird.y, `${facing} ${flap}`, (ctx) =>
    stamp(ctx, facing, 0, 0, { frame: flap, wide: 16, scale }),
  )
  return { shown: reach.questions > 0.8, score: clamp(score, 0, 999) }
}
export function hud(ctx, { score }) {
  ctx.fillStyle = '#f8f8f8'
  ctx.fillRect(0, 0, 160, 16)
  put(ctx, 'skyBar', 0, 4)
  ctx.fillRect(128, 4, 32, 8)
  ;[...String(score).padStart(3, '0')].forEach((digit, i) =>
    put(ctx, 'digits', 128 + i * 8, 4, { frame: Number(digit), wide: 8 }),
  )
}
const drift = 450
export function screen(ctx, time) {
  const up = (time * 30) % drift,
    top = Math.round(1600 - 144 - 20 - up)
  ctx.drawImage(scene, 0, top, 160, 136, 0, 0, 160, 136)
  const x = 78 + Math.sin(time * 1.1) * 44
  for (let i = 0; i < 4; i++) {
    const y = ((time * 46 + i * 40) % 160) - 16,
      from = 78 + Math.sin(time * 1.1 + i * 1.7) * 52
    const gone = y > 40 && Math.abs(from - x) < 16
    if (!gone)
      stamp(ctx, i % 2 ? 'bee' : 'grump', from, y, { frame: Math.floor(time * 5) % 2, wide: 16 })
  }
  for (let i = 0; i < 3; i++) stamp(ctx, 'seed', x, 104 - ((time * 150 + i * 34) % 102))
  stamp(ctx, 'birdUp', x, 114, { frame: Math.floor(time * 9) % 2, wide: 16 })
  put(ctx, 'skyBar', 0, 136)
  ctx.fillStyle = '#f8f8f8'
  ctx.fillRect(128, 136, 32, 8)
  const score = String(Math.floor(time * 0.8) * 10).slice(-3)
  ;[...score.padStart(3, '0')].forEach((digit, i) =>
    put(ctx, 'digits', 128 + i * 8, 136, { frame: Number(digit), wide: 8 }),
  )
}
