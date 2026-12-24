import { clamp, lerp } from '../../math.js'
import { picture } from '../tools.js'
import { say } from '../typeface.js'
import park from './park.json'
import carSheet from '../../../assets/worlds/cars.png?no-inline'
import trackSheet from '../../../assets/worlds/park.png?no-inline'

// Clover Park as the game itself shows it, at the Game Boy's own 160 by 144.
const W = 160,
  H = 144
const hud = 16
let sprites, track
export async function load() {
  ;[sprites, track] = await Promise.all([picture(carSheet), picture(trackSheet)])
}

// The game's own racing line, sampled every eighth station. Paces and grid slots are the ROM's.
const every = 8
const grid = [
  { from: -75, pace: 128, lane: 0 },
  { from: -18, pace: 114, lane: -16 },
  { from: -37, pace: 104, lane: 16 },
  { from: -56, pace: 94, lane: 0 },
]
function along(station, lane) {
  const { length, nodes } = park
  const at = (((station % length) + length) % length) / every
  const count = nodes.length / 3,
    i = Math.floor(at) % count,
    j = (i + 1) % count,
    u = at - Math.floor(at)
  const turn = ((nodes[3 * j + 2] - nodes[3 * i + 2] + 384) % 256) - 128
  const angle = nodes[3 * i + 2] + turn * u,
    radians = (angle * Math.PI) / 128
  return {
    x: lerp(nodes[3 * i], nodes[3 * j], u) + Math.cos(radians) * lane,
    y: lerp(nodes[3 * i + 1], nodes[3 * j + 1], u) + Math.sin(radians) * lane,
    frame: Math.round(angle / 16) & 15,
  }
}
// Four cars from the starting grid. Scarlet moves across to pass whoever is just ahead.
function field(seconds) {
  const frames = Math.max(0, seconds * 60)
  const launch = (pace) => {
    const speed = pace / 64,
      ramp = pace / 2
    return frames < ramp ? (speed * frames * frames) / (2 * ramp) : speed * (frames - ramp / 2)
  }
  const run = grid.map(({ from, pace, lane }) => ({ station: from + launch(pace), lane }))
  const [scarlet, ...rivals] = run
  scarlet.lane = frames ? 0 : 16
  for (const rival of rivals) {
    const near = clamp(1.6 - Math.abs(rival.station - scarlet.station) / 34, 0, 1)
    scarlet.lane += near * (rival.lane > 0 ? -16 : 18)
  }
  scarlet.lane = clamp(scarlet.lane, -24, 24)
  if (frames < 60) rivals[2].lane = lerp(-16, 0, frames / 60)
  return {
    cars: run.map(({ station, lane }) => along(station, lane)),
    lap: clamp(Math.floor(scarlet.station / park.length) + 1, 1, 3),
    place: 1 + rivals.filter(({ station }) => station > scarlet.station).length,
  }
}

export function car(ctx, i, frame, x, y) {
  ctx.drawImage(sprites, frame * 16, i * 16, 16, 16, Math.round(x - 8), Math.round(y - 8), 16, 16)
}
export function display(ctx, { place, lap, speed, sign = '' }) {
  const y = H - hud,
    gold = '#ffd638',
    white = '#fff8e0'
  ctx.fillStyle = '#101830'
  ctx.fillRect(0, y, W, hud)
  if (sign) say(ctx, sign, Math.floor((20 - sign.length) / 2) * 8, y, gold)
  else say(ctx, '-'.repeat(Math.round(speed * 20)), 0, y, gold)
  say(ctx, '#LAP', 0, y + 8, gold)
  say(ctx, lap + '/3', 40, y + 8, white)
  say(ctx, 'POS', 96, y + 8, gold)
  say(ctx, place + '/4', 128, y + 8, white)
  say(ctx, '#', 152, y + 8, gold)
}
export function race(ctx, seconds) {
  const { cars, lap, place } = field(seconds)
  const left = clamp(Math.round(cars[0].x - W / 2), 0, track.width - W),
    top = clamp(Math.round(cars[0].y - 74), 0, track.height - H)
  ctx.drawImage(track, left, top, W, H, 0, 0, W, H)
  for (const i of [3, 2, 1, 0]) car(ctx, i, cars[i].frame, cars[i].x - left, cars[i].y - top)
  const sign = seconds < 0 ? '// CLOVER PARK //' : seconds < 1.2 ? '// GO! //' : ''
  display(ctx, { place, lap, speed: clamp(seconds / 2, 0, 1), sign })
}
