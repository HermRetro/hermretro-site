import { lerp } from '../../math.js'
import { pixels } from '../../pixels.js'
import { tint } from '../../scene/palette.js'
import { brushes } from '../../scene/brushes.js'
import { painters, coastline } from '../../scene/scenes.js'
import { dusk, edge, graph, line, outlined, sheet } from '../easel.js'
import { feet } from './map.js'

const colors = {
  forest: ['#11172f', '#141e3e', '#232953', '#343361', '#524268', '#875970', '#cf7c78'],
  hills: ['#121832', '#182043', '#232852', '#322c5a', '#51406a', '#794866', '#ad636f'],
  town: ['#0e142d', '#131a34', '#1b2344', '#20294f', '#27315d', '#35416e'],
}
export const load = async () => {}
export function paint(shape, kind, name) {
  const { phone, unit, pad, width, top, drawn } = shape
  const foot = feet[phone ? 'phone' : 'desktop']
  const row = (y) => Math.round((y - top) / unit)
  const theme = Number(name),
    left = -pad,
    right = width - pad
  const lamps = [],
    stars = []
  // A brush for one picture. `lit` gives the windows their own light.
  function easel(ctx, seed, { lit = false, flat = '' } = {}) {
    let next = seed
    const rand = () => (next = (next * 16807) % 2147483647) / 2147483647
    const hue = tint(theme),
      fill = pixels(ctx)
    const dot = (color, ...box) => fill(flat || hue(color), ...box)
    const raw = (color, ...box) => fill(flat || (lit ? color : hue('#1d1b38')), ...box)
    const brush = brushes(dot, rand, left, right)
    const kept = lit ? lamps : []
    const paint = (y) =>
      painters(
        {
          ...{ m: phone, w: width, pad, left, right, span: right - pad, unit, floor: 0 },
          ...{ at: (up) => Math.round(up) * unit + y, dot, raw, rand, brush },
          ...{ lamps: kept, waves: [] },
        },
        coastline(phone),
      )
    return { dot, rand, brush, paint }
  }
  const stand = (ctx, name, y, options) => {
    ctx.save()
    ctx.translate(0, row(y))
    easel(ctx, y, options)
      .paint(y)
      [name](() => {}, phone ? 16 : 40)
    ctx.restore()
  }
  function sky(ctx, name, from, to) {
    const { dot, rand, brush } = easel(ctx, to)
    brush.bands(row(from), row(to), colors[name])
    for (let i = 0; i < ((row(to) - row(from)) * width) / 580; i++) {
      const x = Math.floor(rand() * width - pad),
        y = Math.floor(lerp(row(from), row(to), 0.08 + rand() * 0.7))
      if (i % 6) dot(i % 13 ? '#76779b' : '#ffe2ae', x, y)
      else stars.push([x * unit, top + y * unit, rand() * 7, i % 18 === 0])
    }
  }
  function plan(ctx, area) {
    graph(ctx, area)
    for (const [y, name] of /** @type {[number, string][]} */ ([
      [foot.hills, 'racecourse'],
      [foot.grove, 'forest'],
      [foot.town, 'town'],
    ])) {
      const high = 130,
        deep = 12
      const skyline = outlined(
        width,
        high + deep,
        (ink) => {
          ink.translate(pad, high)
          const { brush, rand } = easel(ink, y, { flat: '#fff' })
          if (name === 'forest')
            for (let i = 0; i < (phone ? 9 : 22); i++)
              brush.pine(rand() * width - pad, 0, 40 + rand() * 70, '#fff', '')
          else if (name === 'racecourse') brush.ridge(76, 34, '#fff', { foot: deep })
          else
            for (let x = left + 10; x < right; x += 46 + rand() * 20)
              easel(ink, y + Math.round(x), { flat: '#fff' })
                .paint(y)
                .cottage(x, 0, 20, false)
          ink.fillStyle = '#fff'
          ink.fillRect(left, 0, width, deep)
        },
        line,
      )
      ctx.drawImage(skyline, left, row(y) - high)
    }
    edge(ctx, area)
    dusk(ctx, area)
  }
  function land(ctx, area) {
    sky(ctx, 'hills', top + drawn * unit, foot.hills)
    sky(ctx, 'forest', foot.hills, foot.grove)
    sky(ctx, 'town', foot.grove, foot.town)
    stand(ctx, 'racecourse', foot.hills)
    stand(ctx, 'forest', foot.grove)
    stand(ctx, 'town', foot.town, { lit: kind === 'second' })
    dusk(ctx, area, 30)
  }
  function start(ctx) {
    sky(ctx, 'forest', top, foot.forest)
    stand(ctx, 'forest', foot.forest)
  }
  const part = kind === 'top' ? { from: 0, rows: drawn } : { from: drawn }
  const image = sheet({ ...shape, ...part }, { top: start, sketch: plan }[kind] ?? land)
  return { ...image, notes: { stars, lamps } }
}
