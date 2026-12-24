import where from '../sheets.json'
import sheet from '../../../assets/worlds/cup.png?no-inline'
import meadow from '../../../assets/worlds/race-1.png?no-inline'
import park from '../../../assets/worlds/race-2.png'
import crown from '../../../assets/worlds/race-3.png'
import { clamp } from '../../math.js'
import { chance, field, mod, part, picture, stamper } from '../tools.js'
import { gate, of } from './map.js'

export const looks = [
  ['Meadow Downs', meadow],
  ['Haybale Park', park],
  ['Crown Stakes', crown],
]
export const usual = 0
export const copy = () => ({
  idea: 'A horse racing cup against three rivals',
  questions: [
    ['How do you pull ahead?', 'Hold A to gallop.'],
    ['How many races?', 'Three.'],
  ],
  build: ['Draw three tracks', 'Add rivals and stamina', 'Write the race music', 'Compile the ROM'],
  change: 'Make it the best you can with what you have',
})
export { sheets, stops } from './map.js'
let turf, put, stamp
export async function load() {
  const [pieces, grass] = await Promise.all([picture(sheet), picture(meadow)])
  turf = grass
  ;({ put, stamp } = stamper(pieces, where.cup))
}

const gaps = [
  [22, 66, 78, 58, -30, -52],
  [22, 50, 44, 20, -48, -74],
  [0, 30, 22, -16, -66, -96],
]
const silks = ['clover', 'biscuit', 'pepper', 'duke']
const nudge = (s, lane, bales) =>
  bales.reduce((sum, [at, side]) => {
    if (Math.abs(lane - side) > 14) return sum
    return sum - Math.sign(side) * 17 * part(1 - Math.abs(s - at) / 34, 0, 0.6)
  }, 0)
export function draw(pen, { s: station, reach, time, phone, walk, still, place }) {
  const track = of(phone),
    { course, scale, start, finish, bales } = track
  const s = clamp(station, gate, finish)
  const lanes = [-13, 13, -13]
  const rivals = field(s, track, gaps).map((at, i) => ({ s: at, lane: lanes[i], name: silks[i + 1] }))
  const free = rivals.reduce(
    (sum, rival) => sum - Math.sign(rival.lane) * clamp(1.6 - Math.abs(rival.s - s) / 22, 0, 1),
    0,
  )
  const lane = s < start ? 13 * clamp(1 - (start - s) / 50, 0, 1) : 13 * clamp(free || 1, -1, 1)
  const dropped = part(reach.idea, 0.55, 0.96)
  const herd = rivals.map((rival, i) => ({ ...rival, fall: part(dropped * 3 - i, 0, 0.8) }))
  herd.push({ s, lane, name: silks[0], fall: 1 })
  const spots = herd
    .filter((horse) => horse.fall)
    .map((horse) => {
      const spot = course.at(horse.s, clamp(horse.lane + nudge(horse.s, horse.lane, bales), -17, 17))
      return { ...horse, ...spot }
    })
    .sort((a, b) => a.y - b.y)
  for (const { name, x, y, frame, fall, s: at } of spots) {
    const across = frame > 9 ? -1 : frame < 7 ? 1 : 0,
      ahead = walk < 0 ? -1 : 1
    const pose = across ? (across * ahead > 0 ? 4 : 6) : ahead > 0 ? 0 : 2
    const step = still || !walk ? 0 : Math.floor(at / 9 + time * 5) % 2
    place(x * scale, y * scale, 'shadow', (ctx) => {
      ctx.fillStyle = '#0006'
      ctx.fillRect(-6 * scale, 6 * scale, 12 * scale, 2 * scale)
    })
    if (walk && !still)
      for (let i = 0; i < 3; i++) {
        const age = (time * 3 + i / 3) % 1
        pen.fillStyle = '#f0d098'
        const behind = course.at(at - ahead * (7 + age * 9), 0)
        const here = course.at(at, 0)
        pen.fillRect(
          Math.round(x + behind.x - here.x + (i - 1) * 4) * scale,
          Math.round(y + behind.y - here.y + 5 - age * 4) * scale,
          ...[(age < 0.5 ? 2 : 1) * scale, (age < 0.5 ? 2 : 1) * scale],
        )
      }
    const lifted = (y - (1 - fall * fall) * 70) * scale
    place(x * scale, lifted, `${name} ${pose + step}`, (ctx) =>
      stamp(ctx, name, 0, 0, { frame: pose + step, wide: 16, scale }),
    )
  }
  if (s >= finish - 1 && !still)
    for (let i = 0; i < 46; i++) {
      const age = (time * 0.35 + chance(i, 4)) % 1
      const { x, y } = course.at(finish)
      pen.fillStyle = ['#f04848', '#f8d040', '#f8f8e8', '#4888f8'][i % 4]
      pen.fillRect(
        Math.round(x + (chance(i, 9) - 0.5) * 110 + Math.sin(time * 3 + i) * 3) * scale,
        Math.round(y - 70 + age * 90) * scale,
        ...[scale, 2 * scale],
      )
    }
  const share = (s - start) / (finish - start)
  return {
    shown: reach.questions > 0.42,
    lap: 1 + clamp(Math.floor(share * 4), 0, 3),
    gauge: share <= 0 ? 8 : Math.round(8 - 7 * mod(share * 4, 1)),
  }
}
export function hud(ctx, { lap, gauge }) {
  put(ctx, 'top0', 0, 0)
  put(ctx, 'laps', 24, 0, { frame: lap, wide: 8 })
  put(ctx, 'gauge' + Math.floor(gauge / 3), 72, 4, { frame: gauge % 3, wide: 32 })
}
// One lap of the game's oval, corner to corner.
const oval = [
  [40, 124],
  [122, 124],
  [140, 108],
  [140, 58],
  [122, 38],
  [40, 38],
  [20, 58],
  [20, 108],
]
const legs = oval.map((from, i) => {
  const to = oval[(i + 1) % 8]
  return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) }
})
const around = legs.reduce((sum, leg) => sum + leg.length, 0)
function lapAt(distance) {
  let left = mod(distance, around)
  for (const { from, to, length } of legs) {
    if (left <= length) {
      const u = left / length,
        [dx, dy] = [to[0] - from[0], to[1] - from[1]]
      return {
        x: from[0] + dx * u,
        y: from[1] + dy * u,
        pose: Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 4 : 6) : dy > 0 ? 0 : 2,
      }
    }
    left -= length
  }
}
export function screen(ctx, time) {
  ctx.drawImage(turf, 0, 0)
  const field = silks.slice(0, 3).map((name, i) => {
    const pace = [47, 44, 41][i],
      inside = [0, 9, -8][i]
    const spot = lapAt(60 + [0, 26, 48][i] + ((time * pace) % (around * 4)))
    const pull = 1 - inside / 60
    return { name, pose: spot.pose, x: 80 + (spot.x - 80) * pull, y: 81 + (spot.y - 81) * pull }
  })
  for (const { name, x, y, pose } of field.sort((a, b) => a.y - b.y))
    stamp(ctx, name, x, y - 4, { frame: pose + (Math.floor(time * 9) % 2), wide: 16 })
  const laps = (time * 47) / around
  put(ctx, 'laps', 24, 0, { frame: 1 + (Math.floor(laps) % 4), wide: 8 })
  const gauge = Math.round(8 - 7 * mod(laps * 2, 1))
  put(ctx, 'gauge' + Math.floor(gauge / 3), 72, 4, { frame: gauge % 3, wide: 32 })
}
