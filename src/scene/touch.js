import { clamp, ease, lerp } from '../math.js'
import { pixels } from '../pixels.js'

const reach = 420
const cursor = { x: 0, y: 0, inside: false }
const swarm = { x: 0, y: 0, pull: 0, time: 0 }
let marks = []

export function follow({ clientX, clientY, pointerType }) {
  if (pointerType === 'touch') return
  Object.assign(cursor, { x: clientX, y: clientY, inside: true })
}
export function leave() {
  cursor.inside = false
}

export function gather(viewTop, time, { W, zoom, stageWidth }) {
  const dt = clamp(time - swarm.time, 0, 0.1)
  swarm.time = time
  const x = (cursor.x - (stageWidth - W * zoom) / 2) / zoom,
    y = cursor.y / zoom + viewTop
  if (swarm.pull < 0.01) Object.assign(swarm, { x, y })
  swarm.x = lerp(swarm.x, x, 1 - Math.exp(-5 * dt))
  swarm.y = lerp(swarm.y, y, 1 - Math.exp(-5 * dt))
  swarm.pull = lerp(swarm.pull, cursor.inside ? 1 : 0, 1 - Math.exp(-2 * dt))
}
export function lure(x, y, k, time) {
  const near = ease(clamp(2 - (2 * Math.hypot(x - swarm.x, y - swarm.y)) / reach, 0, 1)) * swarm.pull
  if (!near) return [x, y, 0]
  const angle = k * 5 + time * 1.3,
    orbit = 30 + (k % 3) * 14
  return [
    lerp(x, swarm.x + orbit * Math.cos(angle), near),
    lerp(y, swarm.y + orbit * 0.7 * Math.sin(angle), near),
    near,
  ]
}

export function ripple(x, y, time) {
  marks.push({ draw: rings, x, y, time, life: 1.5 })
}
export function wish(x, y, time) {
  marks.push({ draw: streak, x, y, time, life: 0.9 })
}
function rings(rect, pen, { x, y }, u, unit) {
  for (const delay of [0, 0.22]) {
    const age = (u - delay) / (1 - delay)
    if (age <= 0) continue
    pen.globalAlpha = 0.85 * (1 - age)
    const radius = (4 + 22 * age) * unit
    for (let i = 0; i < 28; i++) {
      const angle = (Math.PI * i) / 14
      rect('#ffe3b3', x + radius * Math.cos(angle), y + radius * 0.3 * Math.sin(angle), unit * 2, unit)
    }
  }
}
function streak(rect, pen, { x, y }, u, unit) {
  for (let i = 0; i < 24; i++) {
    const at = u * 1.25 - i * 0.012
    if (at < 0 || at > 1) continue
    pen.globalAlpha = Math.min(1, (1 - at) * 4) * (1 - i / 24) ** 1.4
    const size = i ? unit : unit * 2
    rect(i < 4 ? '#fffbd9' : '#ffbc89', x - 104 * unit * at, y + 46 * unit * at, size, size)
  }
}
export function wakes(pen, time, unit) {
  const rect = pixels(pen)
  marks = marks.filter((mark) => time - mark.time < mark.life)
  for (const mark of marks) mark.draw(rect, pen, mark, (time - mark.time) / mark.life, unit)
  pen.globalAlpha = 1
}
