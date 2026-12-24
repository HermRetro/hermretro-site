import { race, car, display } from './race.js'
import { clamp, lerp } from '../../math.js'
import { field, part } from '../tools.js'
import { lands, of } from './map.js'
import mesa from '../../../assets/covers/mesa.png'
import port from '../../../assets/covers/apex-sprint-gp.png'
import finish from '../../../assets/covers/photo-finish.png'

export const looks = [
  ['Red Mesa', mesa],
  ['Port Azure', port],
  ['Photo Finish', finish],
]
export const covers = [mesa, port, finish]
export const usual = 1
export { sheets, stops } from './map.js'
export const copy = (look) => ({
  idea: 'A top-down racing cup with four cars',
  questions: [
    ['Which car do you drive?', 'The red one.'],
    ['How long is a race?', 'Three laps.'],
  ],
  build: ['Build three circuits', 'Add cars and handling', 'Set the cover art', 'Compile the ROM'],
  change: lands[look] === 'canyon' ? 'Add a circuit by the sea' : 'Add a circuit in the desert',
})
export { load } from './race.js'
// How far each rival leads along the course.
const gaps = [
  [57, 128, 150, 120, -70, -96],
  [38, 92, 104, 62, -46, -64],
  [19, 58, 56, 18, -30, -34],
]
const around = [
  [-19, -21, 10, 2],
  [9, -21, 10, 2],
  [-19, -21, 2, 10],
  [17, -21, 2, 10],
  [-19, 19, 10, 2],
  [9, 19, 10, 2],
  [-19, 11, 2, 10],
  [17, 11, 2, 10],
]
export function draw(pen, { s: station, reach, time, phone, place }) {
  const drive = of(phone),
    { course, start, finish } = drive
  const s = clamp(station, 22, finish)
  const lanes = [-16, 16, -16]
  const rivals = field(s, drive, gaps).map((at, i) => ({ s: at, lane: lanes[i] }))
  const dodge = rivals.reduce(
    (sum, rival) => sum - Math.sign(rival.lane) * clamp(1.5 - Math.abs(rival.s - s) / 30, 0, 1),
    0,
  )
  const lane =
    s < start
      ? 16 * clamp(1 - (start - s) / 70, 0, 1)
      : lerp(16, 15 * clamp(dodge, -1, 1), clamp((s - start) / 60, 0, 1))
  const dropped = part(reach.idea, 0.55, 0.96)
  for (const [i, rival] of rivals.entries()) {
    const fall = part(dropped * 3 - i, 0, 0.8)
    if (!fall) continue
    const { x, y, frame } = course.at(rival.s, rival.lane)
    place(x, y - (1 - fall * fall) * 60, `car ${i + 1} ${frame}`, (ctx) => car(ctx, i + 1, frame, 0, 0))
  }
  const own = course.at(s, lane)
  place(own.x, own.y, `car 0 ${own.frame}`, (ctx) => car(ctx, 0, own.frame, 0, 0))
  if (reach.questions > 0 && s < start + 4) {
    const settled = reach.questions > 0.36,
      at = settled ? 0 : [1, 2, 3, 2, 1, 0][Math.floor(time * 4) % 6]
    const { x, y } = course.at(...drive.slots[at])
    pen.fillStyle = settled ? '#ffce8a' : '#fff8e8'
    for (const [dx, dy, w, h] of around) pen.fillRect(Math.round(x) + dx, Math.round(y) + dy, w, h)
  }
  const share = (s - start) / (finish - start)
  return {
    shown: share > 0.004,
    place: 1 + rivals.filter((rival) => rival.s > s).length,
    lap: 1 + clamp(Math.floor(share * 3), 0, 2),
    speed: Math.round(20 * clamp(share * 30, 0, 1)) / 20,
  }
}
export function hud(ctx, state) {
  ctx.setTransform(1, 0, 0, 1, 0, -128)
  display(ctx, state)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}
export const screen = (ctx, time) => race(ctx, (time % 26) - 0.8)
