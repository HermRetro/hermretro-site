import { pixels } from '../pixels.js'

let marks = []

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
  const rect = pixels(pen, unit)
  marks = marks.filter((mark) => time - mark.time < mark.life)
  for (const mark of marks) mark.draw(rect, pen, mark, (time - mark.time) / mark.life, unit)
  pen.globalAlpha = 1
}
