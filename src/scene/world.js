import { motion } from '../shared.js'
import { pixels } from '../pixels.js'
import { paintLand } from './land.js'
import { drift } from './layers.js'
import { shiftSky, meteors } from './sunset.js'
import { cameos } from './cameos.js'
import { ripple, wish, wakes } from './touch.js'
let land

export function scenery(layout, theme = 0) {
  land = paintLand(layout, theme)
}

const windowReach = 26
function lampNear(x, y) {
  const distance = (lamp) => Math.hypot(lamp.x + lamp.w / 2 - x, lamp.y + lamp.h / 2 - y)
  const near = land.lamps.filter((lamp) => distance(lamp) < windowReach)
  return near.sort((a, b) => distance(a) - distance(b))[0]
}
export function touch(x, y, time) {
  const lamp = lampNear(x, y)
  if (lamp) lamp.off = !lamp.off
  else if (motion.matches) return
  else if (land.water(x, y)) ripple(x, y, time)
  else wish(x, y, time)
}
const steps = 7
function shine(rect, pen, time, { phone, unit }, beacon) {
  const { x, y } = land.lighthouse,
    turn = time * 0.57,
    reach = phone ? 104 : 132
  for (const side of [-1, 1]) {
    const lean = side * Math.cos(turn),
      toward = 0.5 + 0.5 * side * Math.sin(turn),
      length = reach * Math.abs(lean) * beacon
    for (let i = 7; i < length; i += 2) {
      const fade = Math.ceil(steps * (1 - i / length)) / steps
      const spread = 3 + i * (0.12 + 0.1 * toward)
      pen.globalAlpha = 0.86 * fade * (0.6 + 0.4 * toward)
      rect(
        '#fff3c4',
        x + Math.sign(lean) * i * unit,
        y + (3 + i * 0.05 - spread / 2) * unit,
        2 * unit,
        spread * unit,
      )
    }
    for (let i = 0; i < 16; i++) {
      const row = 3 + i * 2.4,
        at = x + lean * reach * unit * (0.62 + 0.3 * Math.sin(i * 2.4))
      const wide = (4 + 9 * Math.abs(Math.sin(i * 1.7 + time * 1.1))) * unit
      if (!land.water(at - wide, land.horizon + row * unit)) continue
      pen.globalAlpha = beacon * (0.3 + 0.4 * toward) * (1 - i / 20)
      rect('#ffe9b0', at - wide / 2, land.horizon + row * unit, wide, unit)
    }
  }
  for (let i = 0; i < 18; i++) {
    const row = 20 + i * 2,
      wide = (5 + i * 0.4 + 4 * Math.sin(time * 1.9 + i * 1.3)) * unit
    if (!land.water(x - wide, land.horizon + row * unit)) continue
    pen.globalAlpha = 0.62 * beacon * (1 - i / 22)
    rect('#fff0b8', x - wide / 2 + Math.sin(time + i) * 2 * unit, land.horizon + row * unit, wide, unit)
  }
  for (const [w, h] of [
    [27, 11],
    [21, 17],
    [13, 21],
  ]) {
    pen.globalAlpha = 0.16 * beacon
    rect('#ffe7a5', x - ((w - 1) / 2) * unit, y + (2.5 - h / 2) * unit, w * unit, h * unit)
  }
  pen.globalAlpha = beacon
  rect('#fff3be', x - 6 * unit, y - 2 * unit, 13 * unit, 9 * unit)
}
export function atmosphere(viewTop, tm, pen, layout, beacon) {
  const { rise, sceneHeight, unit, pad } = layout
  const { skyTop, end, stars, flies, lamps, smoke, waves, shade } = land
  const reduce = motion.matches
  if (viewTop < skyTop) shiftSky(reduce ? 0 : Math.max(0, viewTop + rise), tm)
  drift(viewTop, reduce, layout)
  const L = viewTop - 40,
    B = viewTop + sceneHeight + 40,
    time = reduce ? 0 : tm
  const rect = pixels(pen, unit)
  for (const [x, y, k, big] of stars) {
    if (y < L || y > B) continue
    const a = 0.65 + 0.35 * Math.sin(time * (0.8 + k * 0.19) + k)
    pen.globalAlpha = a
    rect('#ffe6b5', x, y)
    if (big && a > 0.74) {
      rect('#fff0c4', x - 2 * unit, y, 5 * unit)
      rect('#fff0c4', x, y - 2 * unit, unit, 5 * unit)
    }
  }
  for (const [x, y, k] of flies) {
    if (y < L || y > B) continue
    const a = 0.5 + 0.5 * Math.sin(time * (1 + k * 0.11) + k),
      X = x + Math.sin(time * 0.87 + k) * 14,
      Y = y + Math.cos(time * 0.6 + k) * 9
    pen.globalAlpha = a * 0.15
    rect('#ffbf60', X - unit, Y - unit, 3 * unit, 3 * unit)
    pen.globalAlpha = a
    rect('#ffe290', X, Y)
  }
  for (const { x, y, w, h, k, off } of lamps) {
    if (y < L || y > B) continue
    pen.globalAlpha = off ? 0.86 : 0.1 + 0.07 * Math.sin(time * 2 + k)
    if (off) rect('#1c1a33', x, y, w, h)
    else rect('#ffb660', x - 2 * unit, y - 2 * unit, w + 4 * unit, h + 4 * unit)
  }
  for (const [x, y, k] of smoke)
    if (y > L && y < B + 90)
      for (let j = 0; j < 6; j++) {
        const a = (time * 0.29 + k + j / 6) % 1
        pen.globalAlpha = 0.33 * (1 - a)
        rect(shade('#e4b0ac'), x + a * 17 + 4 * Math.sin(k + a * 8), y - a * 66, 6 + 8 * a, 5 + 7 * a)
      }
  if (B > end) {
    for (const [x, y, k] of waves) {
      if (y < L || y > B) continue
      pen.globalAlpha = 0.52 + 0.37 * Math.sin(time * 2 + k)
      rect(shade('#ffcd98'), x + Math.cos(time + k) * 7, y, 6 + k * 4, unit)
    }
    if (beacon) shine(rect, pen, time, layout, beacon)
  }
  cameos(pen, time, reduce, (y) => y > L - 120 && y < B + 120, layout, land)
  wakes(pen, time, unit)
  pen.globalAlpha = 1
  if (viewTop > skyTop && !reduce) {
    pen.save()
    pen.translate(-pad, 0)
    meteors(pen, time, (viewTop + 20) / unit, Math.min(sceneHeight * 0.21, 155) / unit)
    pen.restore()
  }
}
