// Render the two edits of the sandbox session. Run from the website root.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas'
import { boot } from '../games/harness.mjs'
import { demoInput, playAt, frameSeconds } from '../src/games/demo.js'

const fps = 24
const clamp = (x) => Math.max(0, Math.min(x, 1))
function ease(t) {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}
// Interpolate a sequence of [seconds, ...coordinates] in source pixels.
function track(t, points) {
  const next = points.findIndex(([at]) => at > t)
  if (next < 1) return points[next < 0 ? points.length - 1 : 0].slice(1)
  const [a, ...from] = points[next - 1],
    [b, ...to] = points[next]
  return from.map((x, i) => x + (to[i] - x) * ease((t - a) / (b - a)))
}

const cuts = [
  [0, 'idea'],
  [5.5, 'q1'],
  [8.3, 'q2'],
  [10.5, 'brief'],
  [13, 'style'],
  [15.3, 'dusk'],
  [17, 'cover'],
  [18.42, 'leap'],
  [19.5, 'levels'],
  [22, 'progress'],
  [23.45, 'ready'],
]
// [time, desktop x/y, phone x/y]. Phone taps have no mouse pointer.
const clicks = [
  [0.88, 440, 398, 48, 349],
  [4.12, 748, 541, 65, 590],
  [5.32, 1004, 476, 473, 429],
  [8.13, 865, 787, 365, 787],
  [10.33, 865, 787, 365, 787],
  [12.84, 950, 702, 450, 705],
  [15.3, 530, 557, 244, 554],
  [16.85, 950, 702, 450, 705],
  [18.42, 225, 498, 98, 533],
  [19.35, 950, 702, 450, 705],
  [21.87, 950, 702, 450, 705],
  [24.86, 323, 680, 244, 682],
]
function focus(time, phone) {
  if (phone)
    return track(time, [
      [0, 256, 414, 1],
      [0.9, 199, 380, 1.32],
      [3.4, 199, 380, 1.32],
      [4, 256, 414, 1],
      [5.5, 256, 414, 1],
      [6.15, 256, 597, 1.06],
      [10.5, 256, 597, 1.06],
      [10.55, 256, 414, 1],
      [13, 256, 414, 1],
      [14, 256, 548, 1.06],
      [22, 256, 548, 1.06],
      [24.5, 256, 548, 1.06],
    ])
  if (time < 5.5)
    return track(time, [
      [0, 716, 414, 1],
      [0.94, 706, 451, 2.1],
      [3.42, 706, 451, 2.1],
      [4.28, 715, 457, 1.98],
    ])
  if (time < 10.5)
    return track(time, [
      [5.5, 716, 414, 1],
      [6.25, 547, 702, 1.49],
    ])
  if (time < 13)
    return track(time, [
      [10.5, 535, 308, 1.49],
      [11.56, 535, 308, 1.49],
      [12.6, 536, 550, 1.49],
    ])
  if (time < 22)
    return track(time, [
      [13, 716, 414, 1],
      [13.8, 548, 520, 1.42],
      [17, 548, 520, 1.42],
      [17.5, 548, 486, 1.48],
    ])
  if (time < 23.45)
    return track(time, [
      [22, 716, 414, 1],
      [22.6, 548, 554, 1.49],
    ])
  return track(time, [
    [23.45, 548, 500, 1.48],
    [24.3, 371, 610, 1.89],
  ])
}

function studio(ctx, img, t, phone) {
  const { width: w, height: h } = ctx.canvas
  const [x, y, z] = focus(t, phone)
  const ox = Math.round(Math.max(w - w * z, Math.min(0, w / 2 - x * z)))
  const oy = Math.round(Math.max(h - h * z, Math.min(0, h / 2 - y * z)))
  const coords = clicks.map(([time, dx, dy, mx, my]) => [time, ...(phone ? [mx, my] : [dx, dy])])
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(z, z)
  ctx.drawImage(img, 0, 0)
  if (t < 5.5) {
    const left = phone ? 29 : 418,
      top = phone ? 341 : 389
    const typed = clamp((t - 0.92) / 2.42)
    // Reveal the recorded text along the original glyph boundaries.
    const stops = [
      0, 10, 13, 18, 23, 30, 37, 40, 47, 54, 58, 62, 69, 76, 81, 87, 90, 94, 101, 106, 111, 118, 123,
      129, 132, 139, 145, 150, 157, 163, 169, 172, 179, 182, 189, 196, 204, 211, 219, 227,
    ]
    const offset = stops[Math.floor(typed * (stops.length - 1))]
    if (typed < 1) {
      ctx.fillStyle = '#15151e'
      ctx.fillRect(left + offset, top, 232 - offset, 18)
    }
    if (t > 0.88 && t < 3.65) {
      ctx.fillStyle = '#fff4cf'
      ctx.fillRect(left + offset, top + 1, 1, 15)
    }
  }
  for (const [at, cx, cy] of coords) {
    const age = (t - at + 0.08) / 0.32
    if (age < 0 || age > 1) continue
    ctx.globalAlpha = 1 - age
    ctx.strokeStyle = '#ffcf87'
    ctx.lineWidth = (phone ? 5 : 4) / z
    ctx.beginPath()
    ctx.arc(cx, cy, (phone ? 12 : 6) + (age * 25) / z, 0, 2 * Math.PI)
    ctx.stroke()
  }
  ctx.restore()
  if (phone || (t > 22 && t < 23.45)) return
  const moves = [[0, 900, 624]]
  for (const [time, cx, cy] of coords) {
    moves.push([time - 0.06, cx, cy], [time + 0.12, cx, cy])
    if (time === 0.88) moves.push([1.46, 737, 450], [3.45, 737, 450])
  }
  const [px, py] = track(t, moves)
  ctx.save()
  ctx.translate(Math.round(ox + px * z), Math.round(oy + py * z))
  ctx.scale(2, 2)
  ctx.lineWidth = 2
  ctx.strokeStyle = '#141226'
  ctx.fillStyle = '#ffe2a0'
  ctx.beginPath()
  for (const [x, y] of [
    [0, 0],
    [0, 16],
    [5, 12],
    [9, 20],
    [12, 18],
    [8, 11],
    [15, 11],
  ])
    ctx.lineTo(x, y)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}

async function gameplay(phone) {
  const game = await boot('frog-post')
  const screen = createCanvas(160, 144)
  let frame = 0
  return {
    close: game.close,
    draw(ctx, seconds) {
      const { width: w, height: h } = ctx.canvas
      const scale = phone ? 3 : 4
      const x = (w - 160 * scale) / 2,
        y = phone ? 152 : 55
      let pixels
      const end = Math.round(seconds / frameSeconds)
      while (frame < end) {
        const key = demoInput(frame++)
        pixels = game.step(1, ...(key ? [key] : []))
      }
      if (pixels)
        screen
          .getContext('2d')
          .putImageData(new ImageData(new Uint8ClampedArray(pixels), 160, 144), 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = '#141429'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#524661'
      ctx.fillRect(x - 4, y - 4, 160 * scale + 8, 144 * scale + 8)
      ctx.drawImage(screen, x, y, 160 * scale, 144 * scale)
    },
  }
}

async function render(phone) {
  const suffix = phone ? '-phone' : ''
  const images = Object.fromEntries(
    await Promise.all(
      cuts.map(async ([, name]) => [name, await loadImage('assets/tour/' + name + suffix + '.png')]),
    ),
  )
  const { width, height } = images.idea
  const canvas = createCanvas(width, height),
    ctx = canvas.getContext('2d')
  const game = await gameplay(phone)
  const ff = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      width + 'x' + height,
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      '-threads',
      '4',
      '-g',
      '60',
      '-movflags',
      '+faststart',
      'assets/studio/tour' + suffix + '.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const finished = once(ff, 'close')
  for (let i = 0; i < 30 * fps; i++) {
    const t = i / fps
    if (t < playAt) studio(ctx, images[cuts.findLast(([start]) => t >= start)[1]], t, phone)
    else game.draw(ctx, t - playAt + 1 / fps)
    if (!ff.stdin.write(canvas.data())) await once(ff.stdin, 'drain')
  }
  game.close()
  ff.stdin.end()
  if ((await finished)[0]) throw Error('ffmpeg failed')
}
await render(false)
await render(true)
