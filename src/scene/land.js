import { $ } from '../shared.js'
import { lerp } from '../math.js'
import { pixels } from '../pixels.js'
import { themes, tint } from './palette.js'
import { brushes } from './brushes.js'
import { painters } from './scenes.js'
import { plan, depth } from './layers.js'
import { lakeEdges } from './sunset.js'

const skies = {
  lake: ['#11172f', '#151c38', '#1c2448', '#282952', '#39335d', '#55416a', '#74516a'],
  grove: ['#101832', '#141e3e', '#232953', '#343361', '#524268', '#875970', '#cf7c78'],
  hills: ['#121832', '#182043', '#232852', '#322c5a', '#51406a', '#794866', '#ad636f'],
  village: ['#0e142d', '#131a34', '#1b2344', '#20294f', '#27315d', '#35416e'],
  sunrise: ['#101832', '#1b2450', '#343468', '#65497a', '#a45f7c', '#e38b74', '#ffc489'],
}
const places = {
  phone: { skyTop: 740, grove: 1580, hills: 2340, village: 3090, end: 3890, sea: 239, lakeTop: 588 },
  desktop: { skyTop: 800, grove: 1640, hills: 2440, village: 3260, end: 4060, sea: 199, lakeTop: 578 },
}

function coastline(m) {
  const { tx, ty, gy, shore, mx, my, r } = m
    ? { tx: 151, ty: -59, gy: 28, shore: 122, mx: 146, my: -32, r: 30 }
    : { tx: 415, ty: -74, gy: 33, shore: 292, mx: 392, my: -40, r: 46 }
  const bank = (y) => shore + (m ? 12 : 24) * (1 - Math.exp((gy - y) / 9)) + (y - gy) * (m ? 0.3 : 0.7)
  const island = (x) => 38 * Math.exp(-(((x - tx) / 39) ** 2))
  return { tx, ty, gy, shore, mx, my, r, bank, island }
}

export function paintLand({ phone: m, W, H, unit, pad }, theme) {
  const { skyTop, grove, hills, village, end, sea, lakeTop } = places[m ? 'phone' : 'desktop']
  const span = W / unit,
    left = -pad,
    right = span + pad,
    w = right - left
  const row = (y) => (y - skyTop) / unit
  const horizon = end + sea * unit
  const shade = tint(theme)
  const { sun, glow } = themes[theme]
  const stars = [],
    flies = [],
    lamps = [],
    waves = [],
    smoke = []
  let seed = 95201
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  const scenery = $('#sky')
  scenery.width = w
  scenery.height = row(H)
  scenery.style.top = skyTop + 'px'
  scenery.style.height = H - skyTop + 'px'
  let paper, from
  function onto(el, top, offset) {
    const ctx = el.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, pad, offset)
    paper = pixels(ctx)
    from = top
  }
  const raw = (color, x, y, w, h) => paper(color, x, y, w, h)
  const dot = (color, x, y, w, h) => paper(shade(color), x, y, w, h)
  const brush = brushes(dot, rand, left, right)

  function sky(top, bottom, colors, starry = 0.8) {
    brush.bands(top, bottom, colors)
    for (let i = 0; i < ((bottom - top) * w) / 580; i++) {
      const x = Math.floor(rand() * w - pad),
        y = Math.floor(lerp(top, bottom, rand() * starry))
      if (y < top + depth + rand() * 30) continue
      if (i % 6 === 0) stars.push([x * unit, y * unit + from, rand() * 7, i % 18 === 0])
      else dot(i % 13 ? '#76779b' : '#ffe2ae', x, y)
    }
  }
  const lake = lakeEdges(m)
  function lakeFloor(x) {
    const u = (x - lake.left) / (lake.right - lake.left)
    return u > 0 && u < 1 ? (m ? 32 : 45) * (1 - Math.abs(2 * u - 1) ** 2.3) : -1
  }
  function lakeBed() {
    dot('#202841', left, 0, w, 46)
    for (let y = 0; y < 32; y++) dot('#d48a7e', lake.sun - 14 + rand() * 20, y, rand() * 16 + 2)
    for (let x = left; x < right; x++) {
      const y = Math.round(lakeFloor(x) + (rand() - 0.5) * 2)
      dot('#11172f', x, y, 1, 47 - y)
      if (y > 1 && rand() > 0.45) dot('#2f3558', x, y)
    }
  }
  const coast = coastline(m)
  function sunrise() {
    const { mx, my, r } = coast
    const copy = m ? { right: 130, bottom: 160 } : { right: 300, bottom: 168 }
    sky(0, sea, skies.sunrise, 0.4)
    for (let j = -r; j <= r; j++) {
      const k = Math.floor(Math.sqrt(r * r - j * j))
      raw(j > r * 0.5 ? glow : sun, mx - k, sea + my + j, 2 * k + 1)
    }
    for (let i = 0; i < w / 14; i++) {
      const y = sea * (0.52 + rand() * 0.3),
        length = 12 + rand() * 34,
        x = rand() * w - pad
      if (x < copy.right && y < copy.bottom) continue
      dot('#c97a7c', x, y, length, 2)
      dot('#ffd3a0', x + 3, y + 2, length * 0.7)
    }
  }

  onto(scenery, skyTop, 0)
  sky(0, row(grove), skies.lake)
  lakeBed()
  sky(row(grove), row(hills), skies.grove)
  sky(row(hills), row(village), skies.hills)
  sky(row(village), row(end), skies.village)
  for (let i = 0; i < 80; i++) flies.push([rand() * W, skyTop + rand() * (end - skyTop), rand() * 9])
  onto(scenery, end, row(end))
  sunrise()

  const floor = (H - horizon) / unit
  const at = (y) => Math.round(y) * unit + from
  const paint = painters(
    { m, w, pad, left, right, span, unit, floor, at, dot, raw, rand, brush, lamps, smoke, waves },
    coast,
  )
  const scene = (foot, draw) => ({
    foot,
    row: row(foot),
    paint(layer) {
      seed = foot
      draw((kind, top, bottom) => onto(layer(kind, top, bottom), foot, -top))
    },
  })
  plan([
    scene(grove, (layer) => paint.forest(layer, w * 0.135)),
    scene(hills, paint.racecourse),
    scene(village, paint.town),
    scene(end, (layer) => paint.forest(layer, w / 20)),
    scene(horizon, paint.shoreline),
  ])

  function water(x, y) {
    const at = x / unit
    if (y < skyTop) return y > lakeTop && at > lake.left
    if (y < end) return y < skyTop + lakeFloor(at) * unit
    const row = (y - horizon) / unit
    if (row < 18 && row > 14 - coast.island(at)) return false
    return row > 0 && (row < coast.gy || at > coast.bank(row))
  }
  return {
    stars,
    flies,
    lamps,
    waves,
    smoke,
    water,
    shade,
    skyTop,
    end,
    horizon,
    track: hills - 3 * unit,
    road: village + unit,
    hive: lerp(hills, village, 0.33),
    lighthouse: { x: coast.tx * unit, y: horizon + (coast.ty - 10) * unit },
  }
}
