import { $, motion } from '../shared.js'
import { lerp } from '../math.js'
import { pixels } from '../pixels.js'
import { themes, tint } from './palette.js'
import { shiftSky, meteors } from './sunset.js'
import { cameos } from './cameos.js'
import { gather, lure, ripple, wish, wakes } from './touch.js'
let stars = [],
  flies = [],
  lamps = [],
  waves = [],
  smoke = [],
  lakes = [],
  shade,
  hills,
  village,
  skyTop,
  end,
  coast
export function scenery({ phone, W, H, unit, pad }, theme = 0) {
  stars = []
  flies = []
  lamps = []
  waves = []
  smoke = []
  const m = phone,
    span = W / unit,
    w = span + 2 * pad
  skyTop = m ? 740 : 800
  hills = m ? 2340 : 2440
  village = m ? 3090 : 3260
  end = m ? 3890 : 4060
  shade = tint(theme)
  const { sun, glow } = themes[theme]
  let seed = 95201
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const dot = (color, ...box) => raw(shade(color), ...box)
  function surface(selector, top, bottom) {
    const el = $(selector)
    el.width = w
    el.height = Math.round((bottom - top) / unit)
    el.style.height = bottom - top + 'px'
    if (top === skyTop) el.style.top = top + 'px'
    const ctx = el.getContext('2d')
    ctx.translate(pad, 0)
    return pixels(ctx)
  }
  const Y = (y) => Math.round((y - skyTop) / unit)
  function sky(a, b, pal, starry = 0.8) {
    for (let i = 0; i < pal.length; i++) {
      const y = Math.round(lerp(a, b, i / pal.length)),
        h = Math.ceil((b - a) / pal.length)
      dot(pal[i], -pad, y, w, h + 1)
      if (i)
        for (let j = 0; j < 7; j++)
          for (let x = -pad + (j % 2); x < span + pad; x += 2)
            if (j < 3 || rand() > 0.25 * j - 0.7) dot(pal[i - 1], x, y + j)
    }
    for (let i = 0; i < ((b - a) * w) / 580; i++) {
      const x = Math.floor(rand() * w - pad),
        y = Math.floor(lerp(a, b, rand() * starry))
      if (i % 6 === 0) stars.push([x * unit, y * unit + skyTop, rand() * 7, i % 18 === 0])
      else dot(i % 13 ? '#76779b' : '#ffe2ae', x, y)
    }
  }
  function pine(x, y, h, color, light) {
    dot(color, x - 1, y - h, 2, h)
    for (let j = 0; j < 6; j++) {
      const start = y - h + h * j * 0.125
      for (let k = 0; k < h * 0.24; k++) {
        const r = Math.floor((0.24 + 0.104 * j) * k + rand() * 1.7)
        dot(color, x - r, start + k, r * 2 + 1)
        if (light && rand() > 0.53) dot(light, x + r - 1, start + k, 2)
      }
    }
  }
  function ridge(ground, amp, period, col, rim, trees = 0) {
    let jitter = 0
    for (let x = -pad; x < span + pad; x++) {
      jitter = 0.83 * jitter + (rand() - 0.5) * 2
      const y = Math.round(
        ground -
          amp * (0.5 + 0.29 * Math.sin(x / period) + 0.14 * Math.cos(x / 13) + 0.06 * Math.sin(x / 5)) +
          jitter,
      )
      dot(col, x, y, 1, ground - y + 2)
      if (rim && rand() > 0.37) dot(rim, x, y, 1, rand() * 3)
      if (trees && rand() > 0.76) pine(x, y + 3, trees * (0.5 + rand()), col)
    }
  }
  function forest(ground, n) {
    ridge(ground, 52, 39, '#39355d', '#644870', 8)
    ridge(ground, 31, 57, '#222546', null, 18)
    for (let i = 0; i < n; i++) {
      const x = rand() * w - pad
      const h = (0.37 + Math.abs(x / span - 0.5)) * Math.min(149, 70 + rand() * 100)
      pine(x, ground, h, '#101832', '#222647')
    }
  }
  function cottage(x, y, d, lit) {
    const high = Math.round(d * 0.76),
      roof = y - high
    dot('#121632', x - d, roof, 2 * d, high + 4)
    dot('#29233e', x - d + 1, roof + 1, d - 1, high)
    dot('#11152d', x + d * 0.47, roof - d * 0.6, 4, d * 0.75)
    if (lit) smoke.push([(x + d * 0.47) * unit, (roof - d * 0.6) * unit + skyTop, rand() * 10])
    for (let j = 0; j < d * 0.76; j++) {
      const r = Math.floor(j * 1.54)
      dot('#171732', x - r, roof - d * 0.76 + j, 2 * r + 1, 2)
      dot(j % 5 === 0 ? '#a45e69' : '#70465e', x - r, roof - d * 0.76 + j, r + 1, 2)
      dot('#e79170', x - r, roof - d * 0.76 + j, 2)
    }
    for (let k = -1; k <= 1; k++) {
      if (!lit && rand() < 0.55) continue
      const X = x + k * d * 0.61,
        Y = roof + high * 0.25
      raw('#9c5c56', X - 1, Y - 1, 6, 7)
      raw('#ffd88a', X, Y, 4, 5)
      raw('#623e50', X + 2, Y, 1, 5)
      raw('#623e50', X, Y + 2, 4)
      lamp(X, Y, 4, 5)
    }
  }
  function lamp(x, y, w, h) {
    const left = Math.round(x) * unit,
      top = Math.round(y) * unit + skyTop
    lamps.push({ x: left, y: top, w: w * unit, h: h * unit, k: rand() * 6, off: false })
  }
  let raw = surface('#sky', skyTop, end)
  const a = Y(m ? 1580 : 1640),
    b = Y(hills),
    c = Y(village),
    d = Y(end)
  sky(0, a, ['#11172f', '#151c38', '#1c2448', '#282952', '#39335d', '#55416a', '#74516a'])
  const cliff = m ? 80 : 259,
    mid = m ? 138 : 380
  for (let y = 0; y < 45; y++) {
    const from = cliff + Math.floor(y / 4) * 5
    dot('#131a35', -pad, y, from + pad)
    dot('#202841', from, y, Math.max(0, span - from - (m ? 20 : 55)))
    if (y < 30) dot('#d48a7e', mid - 14 + rand() * 20, y, rand() * 16 + 2)
  }
  for (let x = -pad; x < span + pad; x++) {
    const y = 5 + Math.floor((35 + rand() * 4) * Math.exp(-(((x - mid) / (span * 0.23)) ** 2)))
    dot('#11172f', x, y, 1, 46 - y)
  }
  forest(a, w * 0.135)
  sky(a, b, ['#101832', '#141e3e', '#232953', '#343361', '#524268', '#875970', '#cf7c78'])
  ridge(b, 98, 42, '#584568', '#bd7979')
  ridge(b, 79, 28, '#3e375b', '#795672')
  ridge(b, 50, 40, '#282949', '#4c4262', 8)
  ridge(b, 22, 33, '#141b38', null, 13)
  for (let x = -pad; x < span + pad; x += 12 + rand() * 24) pine(x, b, 18 + rand() * 42, '#121832')
  sky(b, c, ['#121832', '#182043', '#232852', '#322c5a', '#51406a', '#794866', '#ad636f'])
  ridge(c, 69, 37, '#44325a', '#86566e')
  ridge(c, 47, 46, '#30294c', null, 8)
  for (let x = -pad; x < span + pad; x += 16 + rand() * 18)
    cottage(x, c - 19 - rand() * 11, 9 + rand() * 9, false)
  for (let x = -pad; x < span + pad; x += 30 + rand() * 20) cottage(x, c - 3, 17 + rand() * 13, true)
  ridge(c, 13, 26, '#0e142d', null, 5)
  sky(c, d, ['#0e142d', '#131a34', '#1b2344', '#20294f', '#27315d', '#35416e'])
  forest(d, Math.round(w / 20))
  for (let x = -pad; x < span + pad; x += 36) {
    const y = c + 4 + Math.abs(Math.sin((x + pad) / 62)) * 16
    dot('#080f24', x, y, 1, 13)
    dot('#ac6f55', x - 3, y + 11, 7, 8)
    raw('#ffda89', x - 2, y + 12, 5, 6)
    dot('#482f47', x - 3, y + 10, 7, 2)
    dot('#482f47', x - 3, y + 18, 7, 2)
    lamp(x - 2, y + 12, 5, 6)
  }
  for (let x = -pad; x < span + pad; x++)
    dot('#090f27', x, c + 4 + Math.abs(Math.sin((x + pad) / 62)) * 16, 1, 2)
  for (let i = 0; i < 80; i++) flies.push([rand() * W, skyTop + rand() * (end - skyTop), rand() * 9])
  raw = surface('#dawn', end, H)
  const h = (H - end) / unit,
    sea = m ? 239 : 199,
    tx = m ? 151 : 415,
    ty = sea - (m ? 59 : 74),
    gy = m ? 267 : 232
  skyTop = end
  sky(0, sea, ['#101832', '#1b2450', '#343468', '#65497a', '#a45f7c', '#e38b74', '#ffc489'], 0.4)
  const mx = m ? 146 : 392,
    my = sea - (m ? 32 : 40),
    r = m ? 30 : 46
  for (let j = -r; j <= r; j++) {
    const k = Math.floor(Math.sqrt(r * r - j * j))
    raw(j > r * 0.5 ? glow : sun, mx - k, my + j, 2 * k + 1)
  }
  for (let i = 0; i < w / 14; i++) {
    const y = sea * (0.52 + rand() * 0.3),
      length = 12 + rand() * 34,
      x = rand() * w - pad
    dot('#c97a7c', x, y, length, 2)
    dot('#ffd3a0', x + 3, y + 2, length * 0.7)
  }
  ridge(sea, 36, 29, '#423457', '#956287')
  ridge(sea, 19, 18, '#1f2747', null, 6)
  dot('#2b3158', -pad, sea, w, h - sea)
  for (let i = 0; i < w * 1.3; i++)
    dot(i % 3 ? '#454a72' : '#9a6a7c', rand() * w - pad, sea + rand() * 90, rand() * 14 + 1)
  for (let i = 0; i < 80; i++)
    waves.push([
      (mx + (rand() - 0.5) * r * 1.7) * unit,
      (sea + 18 + rand() * (h - sea - 18)) * unit + end,
      rand() * 7,
    ])
  for (let x = -pad; x < span + pad; x++) {
    const height = 38 * Math.exp(-(((x - tx) / 39) ** 2)) + rand() * 3
    if (height > 4) dot('#111730', x, sea + 17 - height, 1, height)
  }
  for (let i = 0; i < sea - 14 - ty; i++) {
    const v = 6 + Math.floor(i / 12)
    dot('#121833', tx - v, ty + i, 2 * v + 1)
    raw(i % 24 < 11 ? '#f5b47f' : '#d35456', tx - v + 1, ty + i, v + 2)
    raw(i % 24 < 11 ? '#8b6172' : '#7f4158', tx + 3, ty + i, v - 3)
    if (i % 16 < 5) raw('#202039', tx - 2, ty + i, 3)
  }
  raw('#111836', tx - 12, ty - 2, 25, 4)
  raw('#311e35', tx - 8, ty - 14, 17, 12)
  raw('#3d3a5e', tx - 6, ty - 12, 13, 9)
  raw('#5b5680', tx, ty - 12, 2, 9)
  for (let j = 0; j < 10; j++) {
    raw('#172343', tx - j - 1, ty - 23 + j, 3 + 2 * j)
    raw('#fb9563', tx - j, ty - 23 + j, j)
  }
  raw('#192037', tx, ty - 29, 1, 9)
  raw('#ffda92', tx - 1, ty - 30, 3, 3)
  const shore = m ? 122 : 292
  for (let x = -pad; x < shore; x++) {
    dot('#101630', x, gy, 1, h - gy)
    dot('#646088', x, gy, 1, 6 + rand() * 2)
    dot('#ffb376', x, gy, 1, 1 + rand())
    if (rand() > 0.7) dot('#dc8a73', x, gy - rand() * 4, 1, 4)
  }
  coast = { tx: tx * unit, ty: end + (ty - 10) * unit }
  skyTop = m ? 740 : 800
  lakes = [
    { left: cliff * unit, top: m ? 588 : 578, bottom: skyTop + 12 * unit },
    { left: -Infinity, top: end + sea * unit, bottom: end + gy * unit },
    { left: shore * unit, top: end + gy * unit, bottom: H },
  ]
}

const windowReach = 26
function lampNear(x, y) {
  const distance = (lamp) => Math.hypot(lamp.x + lamp.w / 2 - x, lamp.y + lamp.h / 2 - y)
  const near = lamps.filter((lamp) => distance(lamp) < windowReach)
  return near.sort((a, b) => distance(a) - distance(b))[0]
}
export function touch(x, y, time) {
  const lamp = lampNear(x, y)
  if (lamp) lamp.off = !lamp.off
  else if (motion.matches) return
  else if (lakes.some((lake) => x > lake.left && y > lake.top && y < lake.bottom)) ripple(x, y, time)
  else wish(x, y, time)
}
function shine(rect, pen, time, unit, beacon) {
  const { tx, ty } = coast,
    turn = time * 0.57
  pen.globalAlpha = beacon
  rect('#fff3be', tx - 6 * unit, ty - 2 * unit, 13 * unit, 9 * unit)
  pen.globalAlpha = 0.13 * beacon
  for (const [w, h] of [
    [25, 9],
    [21, 15],
    [13, 19],
  ])
    rect('#ffe7a5', tx - ((w - 1) / 2) * unit, ty + (2.5 - h / 2) * unit, w * unit, h * unit)
  for (let i = 0; i < 240 * beacon; i += 2) {
    pen.globalAlpha = 0.42 * (1 - i / 240)
    rect(
      '#ffe7a5',
      tx + (i + 12) * Math.cos(turn),
      ty - i * 0.08 + Math.sin(turn) * i * 0.09,
      2,
      10 + i * 0.16,
    )
  }
}
export function atmosphere(viewTop, tm, pen, layout, beacon) {
  const { rise, sceneHeight, unit, pad } = layout
  const reduce = motion.matches
  if (viewTop < skyTop) shiftSky(reduce ? 0 : Math.max(0, viewTop + rise), tm)
  const L = viewTop - 40,
    B = viewTop + sceneHeight + 40,
    time = reduce ? 0 : tm
  const rect = pixels(pen)
  gather(viewTop, time, layout)
  for (const [x, y, k, big] of stars) {
    if (y < L || y > B) continue
    const a = 0.65 + 0.35 * Math.sin(time * (0.8 + k * 0.19) + k)
    pen.globalAlpha = a
    rect('#ffe6b5', x, y, 2.5, 2.5)
    if (big && a > 0.74) {
      rect('#fff0c4', x - 4, y, 11, 2)
      rect('#fff0c4', x, y - 5, 2, 13)
    }
  }
  for (const [x, y, k] of flies) {
    if (y < L || y > B) continue
    const [X, Y, near] = lure(
      x + Math.sin(time * 0.87 + k) * 14,
      y + Math.cos(time * 0.6 + k) * 9,
      k,
      time,
    )
    const a = lerp(0.5 + 0.5 * Math.sin(time * (1 + k * 0.11) + k), 1, near * 0.8),
      halo = 3 + Math.round(near) * 2,
      core = 3 + Math.round(near)
    pen.globalAlpha = a * lerp(0.15, 0.3, near)
    rect('#ffbf60', X - halo, Y - halo, core + halo * 2, core + halo * 2)
    pen.globalAlpha = a
    rect('#ffe290', X, Y, core, core)
  }
  for (const { x, y, w, h, k, off } of lamps) {
    if (y < L || y > B) continue
    pen.globalAlpha = off ? 0.86 : 0.1 + 0.07 * Math.sin(time * 2 + k)
    if (off) rect('#1c1a33', x, y, w, h)
    else rect('#ffb660', x - 7, y - 7, 20, 20)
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
    if (beacon) shine(rect, pen, time, unit, beacon)
  }
  cameos(pen, time, reduce, (y) => y > L - 120 && y < B + 120, layout, { hills, village })
  wakes(pen, time, unit)
  pen.globalAlpha = 1
  if (viewTop > skyTop && !reduce) {
    pen.save()
    pen.scale(unit, unit)
    pen.translate(-pad, 0)
    meteors(pen, time, (viewTop + 20) / unit, Math.min(sceneHeight * 0.21, 155) / unit)
    pen.restore()
  }
}
