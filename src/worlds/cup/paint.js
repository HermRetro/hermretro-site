import where from '../sheets.json'
import pieces from '../../../assets/worlds/cup.png?no-inline'
import { dusk, edge as border, graph, line, sheet } from '../easel.js'
import { overlay, rgb } from '../road.js'
import { chance, mod, picture, stamper } from '../tools.js'
import { of } from './map.js'

let put, stamp
export const load = async () => ({ put, stamp } = stamper(await picture(pieces), where.cup))

const themes = [
  {
    turf: '#78c850',
    stripe: '#6abc46',
    dirt: '#d8b070',
    lane: '#f0d098',
    edge: '#886038',
    bed: 'clovers',
  },
  { turf: '#a8c048', stripe: '#9cb43e', dirt: '#c88858', lane: '#e8b080', edge: '#784028', bed: 'pond' },
  {
    turf: '#409848',
    stripe: '#388c40',
    dirt: '#80c860',
    lane: '#a0e078',
    edge: '#387838',
    bed: 'crown',
  },
]
const petals = [
  ['#f070a0', '#f8d040'],
  ['#e87828', '#c03828'],
  ['#e03848', '#e03848'],
]
// How the first version looked: square rails, spotted dirt and a chequered lawn.
const plain = [
  { turf: '#78c850', patch: '#409838', dirt: '#e0b878', edge: '#885830', flag: '#e03838' },
  { turf: '#a8c048', patch: '#88a038', dirt: '#d09868', edge: '#784028', flag: '#e03838' },
  { turf: '#409848', patch: '#387838', dirt: '#90d068', edge: '#285828', flag: '#e03838' },
]
const white = '#f8f8e8'
function finished(theme, { line, finish, half }) {
  const [dirt, lane, edge, rail] = [theme.dirt, theme.lane, theme.edge, white].map(rgb)
  const royal = theme.bed === 'crown'
  return (x, y, s, across, bend) => {
    const n = Math.abs(across)
    if (n >= half - 1) return null
    if (n >= half - 3) return mod(s, 16) < 1 ? edge : rail
    if (n >= half - 4) return edge
    for (const at of [line, finish])
      if (Math.abs(s - at) < 4)
        return (Math.floor((s - at + 4) / 4) + Math.floor((across + 40) / 4)) % 2 ? edge : rail
    if (royal) return mod(s, bend ? 22 : 24) < 12 ? dirt : lane
    const row = Math.floor((across + 40) / 6)
    return mod(across + 40, 6) < 1 && mod(s + row * 17, 46) < 40 ? lane : dirt
  }
}
function first(theme, { line, finish, half }) {
  const [dirt, edge, flag, rail] = [theme.dirt, theme.edge, theme.flag, white].map(rgb)
  return (x, y, s, across) => {
    const n = Math.abs(across)
    if (n >= half + 1) return null
    if (n >= half - 1) return mod(s, 8) < 2 ? rail : null
    if (n >= half - 3) return rail
    if (n >= half - 4) return edge
    for (const at of [line, finish])
      if (Math.abs(s - at) < 4)
        return (Math.floor((s - at + 4) / 4) + Math.floor((across + 40) / 4)) % 2 ? flag : rail
    return chance(Math.floor(s), Math.floor(across)) < 0.035 ? edge : dirt
  }
}
function bed(ctx, x, y, theme, piece) {
  const [w, h] = [50, 36]
  const box = (color, inset) => {
    ctx.fillStyle = color
    ctx.fillRect(x - w / 2 + inset, y - h / 2 + 3, w - 2 * inset, h - 6)
    ctx.fillRect(x - w / 2 + 3, y - h / 2 + inset, w - 6, h - 2 * inset)
  }
  box(theme.edge, 0)
  box(white, 1)
  box(theme.turf, 3)
  stamp(ctx, piece, x, y)
}
const flowers = (ctx, x, y, look) =>
  [0, 1, 2, 3, 4].forEach((i) => {
    const [dx, dy] = [(i % 3) * 7 + (i > 2 ? 3 : 0), Math.floor(i / 3) * 6]
    ctx.fillStyle = petals[look][i % 2]
    ctx.fillRect(x + dx - 1, y + dy, 3, 1)
    ctx.fillRect(x + dx, y + dy - 1, 1, 3)
    ctx.fillStyle = i % 2 ? '#f070a0' : '#f8d040'
    ctx.fillRect(x + dx, y + dy, 1, 1)
  })
/** The race as it was first made. */
function lawn(ctx, area, { course, marked }, look) {
  const { left, right, width, from, rows } = area
  const theme = plain[look]
  ctx.fillStyle = theme.turf
  ctx.fillRect(left, from, width, rows - from)
  ctx.fillStyle = theme.patch
  for (let y = from; y < rows; y += 8)
    for (let x = Math.floor(left / 16) * 16 + (y % 16); x < right; x += 16) ctx.fillRect(x, y, 8, 8)
  overlay(ctx, course, area, first(theme, marked))
}
function stands(ctx, { left, right }, look) {
  ctx.clearRect(left, 0, right - left, 7)
  for (let x = Math.floor(left / 160) * 160; x < right; x += 160) put(ctx, 'stands' + look, x, 0)
}
function drawing(ctx, area, { course, marked, bales, top }) {
  const { half } = course
  graph(ctx, area)
  overlay(ctx, course, area, (x, y, s, across) => {
    const n = Math.abs(across),
      ahead = s - marked.line
    if (n >= half - 1) return null
    if (n >= half - 2) return [128, 152, 220]
    if (Math.abs(ahead) < 4 && n < half - 4)
      return (Math.floor((ahead + 4) / 4) + Math.floor((across + 40) / 4)) % 2
        ? [65, 72, 99]
        : [255, 248, 232]
    if (n < 0.6 && mod(s, 12) < 6) return [96, 120, 190]
    return null
  })
  ctx.strokeStyle = line
  for (const [s, lane] of bales) {
    const spot = course.at(s, lane)
    ctx.strokeRect(Math.round(spot.x) - 7.5, Math.round(spot.y - top) - 3.5, 15, 7)
  }
  border(ctx, area)
}
/** The race as it turned out in the end. */
function dressed(ctx, area, { course, marked, bales, top, free }, look) {
  const { left, right, width, from, rows } = area
  const theme = themes[look]
  ctx.fillStyle = theme.turf
  ctx.fillRect(left, from, width, rows - from)
  ctx.fillStyle = theme.stripe
  for (let x = Math.floor(left / 32) * 32; x < right; x += 32) ctx.fillRect(x, from, 16, rows - from)
  const beds = []
  for (let y = 60; y < rows - 40; y += 8)
    for (let x = Math.ceil(left / 8) * 8 + 30; x < right - 28; x += 8) {
      if (beds.some((b) => Math.hypot(b[0] - x, b[1] - y) < 92) || !free(x, y, 52, 38)) continue
      beds.push([x, y])
      bed(ctx, x, y, theme, theme.bed)
    }
  for (let y = 48; y < rows; y += 22)
    for (let x = Math.floor(left / 30) * 30; x < right; x += 30) {
      const pick = chance(x + 2, y),
        px = Math.round(x + chance(y, x) * 14),
        py = y + Math.round(chance(x, y + 5) * 8)
      if (pick > 0.62 || !free(px + 8, py + 3, 22, 14)) continue
      if (beds.some((b) => Math.abs(b[0] - px - 8) < 38 && Math.abs(b[1] - py - 3) < 30)) continue
      if (pick < 0.08) stamp(ctx, 'bale', px + 8, py + 3)
      else if (pick < 0.2 && free(px + 8, py + 3, 28, 28))
        stamp(ctx, theme.bed === 'crown' ? 'crown' : 'clovers', px + 8, py + 3)
      else flowers(ctx, px, py, look)
    }
  overlay(ctx, course, area, finished(theme, marked))
  ctx.fillStyle = theme.edge
  for (let s = 6; s < course.length; s += 13) {
    const spot = course.at(s, (chance(s, 3) - 0.5) * 34),
      x = Math.round(spot.x),
      y = Math.round(spot.y - top)
    if ([marked.line, marked.finish].some((at) => Math.abs(at - s) < 9)) continue
    ctx.fillRect(x - 1, y - 1, 2, 1)
    ctx.fillRect(x - 2, y, 1, 2)
    ctx.fillRect(x + 1, y, 1, 2)
  }
  for (const [s, lane] of bales) {
    const spot = course.at(s, lane)
    stamp(ctx, 'bale', spot.x, spot.y - top)
  }
}
export function paint(shape, kind, name) {
  const { course, scale, by, line: from, finish, bales } = of(shape.phone)
  const top = shape.top / by,
    look = Number(name)
  const clearings = shape.clearings.map((box) => box.map((n) => n / scale))
  const free = (x, y, w, h) =>
    !clearings.some(
      ([l, t, r, b]) => x + w / 2 > l && x - w / 2 < r && y + top + h / 2 > t && y + top - h / 2 < b,
    ) && course.clear(x, y + top) > Math.max(w, h) / 2 + 3
  const race = { course, bales, top, free, marked: { line: from, finish, half: course.half } }
  if (kind === 'top')
    return sheet(
      { ...shape, from: 0, rows: shape.drawn },
      (ctx, area) => {
        lawn(ctx, area, race, look)
        stands(ctx, area, look)
      },
      scale,
    )
  const draw = { sketch: drawing, first: lawn, second: dressed }[kind]
  const paint = (ctx, area) => {
    draw(ctx, area, race, look)
    if (kind === 'second') {
      const [x, y] = shape.phone ? [44, 4205] : [139, 4790]
      stamp(ctx, 'trophy', x, y / by - top)
    }
    dusk(ctx, area, 84 / scale)
  }
  return sheet({ ...shape, from: shape.drawn }, paint, scale)
}
