import { canvas } from '../../pixels.js'
import { half, radius } from '../course.js'
import { graph } from '../easel.js'
import { overlay, rgb } from '../road.js'
import { chance, mod, picture } from '../tools.js'
import sheet from '../../../assets/worlds/pieces.png?no-inline'

let pieces
export const load = async () => (pieces = await picture(sheet))
const where = {
  ...{ marina: [0, 0, 72, 80], rock: [72, 0, 40, 40], tree: [0, 88, 24, 24], cactus: [24, 88, 16, 24] },
  ...{ standLeft: [112, 0, 32, 32], standRight: [144, 0, 32, 32], boat: [240, 0, 16, 32] },
  ...{
    launch: [120, 88, 32, 16],
    down: [56, 88, 16, 24],
    right: [72, 88, 24, 16],
    left: [96, 88, 24, 16],
  },
  ...{ grass: [168, 88, 8, 8], light: [176, 88, 8, 8], sea: [184, 88, 8, 8], wave: [192, 88, 8, 8] },
  ...{ foam: [200, 88, 8, 8], sand: [208, 88, 8, 8], grit: [216, 88, 8, 8], stones: [224, 88, 8, 8] },
  ...{
    wallLeft: [152, 88, 8, 16],
    wallRight: [160, 88, 8, 16],
    wallUnder: [232, 88, 16, 8],
    wallOver: [0, 112, 16, 8],
  },
}
const ink = Object.fromEntries(
  Object.entries({
    tar: '#626883',
    speck: '#8088a0',
    white: '#f8f8e8',
    cream: '#fff8e8',
    red: '#f83838',
    dark: '#414863',
    edge: '#185840',
  }).map(([name, hex]) => [name, rgb(hex)]),
)
// The start line, the flag and the painted grid.
function markings(s, across, { line, finish, slots }) {
  if (Math.abs(across) > 38) return null
  for (const at of [line, finish]) {
    if (Math.abs(s - at) >= 4) continue
    return (Math.floor((s - at + 4) / 4) + Math.floor((across + 40) / 4)) % 2 ? ink.dark : ink.cream
  }
  for (const [at, lane] of slots) {
    const ahead = s - at - 12,
      aside = Math.abs(across - lane)
    if (ahead >= 1 || ahead <= -6 || aside >= 11) continue
    if (ahead >= 0 || aside >= 10) return ink.white
  }
  return null
}
function surface(x, y, s, across, bend, marks) {
  const n = Math.abs(across)
  const mark = markings(s, across, marks)
  if (mark) return mark
  if (n < 36) {
    return (x % 8 === 0 && y % 8 === 6) || (x % 8 === 4 && y % 8 === 2) ? ink.speck : ink.tar
  }
  const block = s % 16 < 8
  if (bend) return n < 40 ? ink.white : n < half ? (block ? ink.red : ink.white) : null
  if (n < 38) return ink.white
  if (n < 40) return ink.dark
  if (n >= half) return null
  if (s % 8 < 1 || n > 47) return ink.edge
  return block && n > 41 ? ink.red : ink.cream
}

const themes = {
  park: {
    tile: (x, y) => (mod(x + y, 6) < 2 ? 'light' : 'grass'),
    cell: 24,
    grow: (chances) => (chances < 0.44 ? 'tree' : ''),
  },
  canyon: {
    tile: (x, y) => (mod(x + y, 4) === 0 ? 'grit' : mod(x - y, 5) === 0 ? 'stones' : 'sand'),
    cell: 48,
    grow: (chances) => (chances < 0.4 ? 'rock' : chances < 0.78 ? 'cactus' : ''),
  },
  azure: {
    tile: (x, y) => (mod(x + y, 8) < 2 ? 'light' : 'grass'),
    water: (x, y) => (mod(x + y, 4) === 0 ? 'wave' : mod(x - y, 12) === 0 ? 'foam' : 'sea'),
    cell: 48,
    grow: (chances) => (chances < 0.2 ? 'boat' : chances < 0.36 ? 'launch' : ''),
  },
}

/**
 * Paint a stretch of the game's world around the course, `clearings` kept free of scenery.
 * @param {string} name @param {any} course @param {any} size `from` and `rows` paint only a part of it
 */
export function paintWorld(name, course, size) {
  const { left, width, clearings, line, finish, slots, from = 0, rows: only } = size
  const theme = themes[name],
    bottom = Math.ceil((only ?? course.bottom - course.top) / 8) * 8
  const world = canvas(width, bottom - from),
    ctx = world.getContext('2d')
  ctx.translate(-left, -from)
  const put = (piece, x, y) => {
    const [sx, sy, w, h] = where[piece]
    ctx.drawImage(pieces, sx, sy, w, h, Math.round(x), Math.round(y), w, h)
  }
  const first = Math.floor(left / 8),
    columns = Math.ceil(width / 8) + 1,
    top = Math.floor(from / 8),
    rows = bottom / 8
  const room = (x, y) => course.clear(x, y + course.top)
  const free = (x, y, w, h) =>
    room(x + w / 2, y + h / 2) > Math.max(w, h) / 2 + 4 &&
    !clearings.some(([l, t, r, b]) => x < r && x + w > l && y + course.top < b && y + h + course.top > t)
  const shore = 40
  const lands = new Map()
  const land = (x, y) => {
    if (!theme.water) return true
    const bx = Math.floor(x / 4),
      by = Math.floor(y / 4),
      key = bx + ',' + by
    if (!lands.has(key)) lands.set(key, room(bx * 32 + 16, by * 32 + 16) < shore)
    return lands.get(key)
  }
  for (let y = top; y < rows; y++)
    for (let x = first; x < first + columns; x++)
      put(land(x, y) ? theme.tile(x, y) : theme.water(x, y), x * 8, y * 8)
  if (theme.water)
    for (let y = top; y < rows; y++)
      for (let x = first; x < first + columns; x++) {
        if (!land(x, y)) continue
        if (!land(x, y - 1) && x % 2 === 0) put('wallOver', x * 8, y * 8)
        if (!land(x, y + 1) && x % 2 === 0) put('wallUnder', x * 8, y * 8)
        if (!land(x - 1, y) && y % 2 === 0) put('wallLeft', x * 8, y * 8)
        if (!land(x + 1, y) && y % 2 === 0) put('wallRight', x * 8, y * 8)
      }
  const { cell } = theme
  for (let y = Math.floor(from / cell) * cell; y < bottom; y += cell)
    for (let x = Math.floor(left / cell) * cell; x < left + width; x += cell) {
      const piece = theme.grow(chance(x + 5, y + 11))
      if (!piece) continue
      const [, , w, h] = where[piece]
      const px = x + Math.round((cell - w) / 2),
        py = y + Math.round((cell - h) / 2)
      const dry =
        !theme.water ||
        [0, w].every((dx) =>
          [0, h].every((dy) => !land(Math.floor((px + dx) / 8), Math.floor((py + dy) / 8))),
        )
      if (dry && free(px, py, w, h)) put(piece, px, py)
    }
  for (const part of course.parts) {
    const y = part.y - course.top
    if (!part.bend && part.heading === Math.PI) {
      for (let at = Math.ceil(y / 32) * 32 + 16; at + 48 < y + part.length; at += 32) {
        const [side, x] = mod(Math.floor(at / 160), 2)
          ? ['standLeft', part.x - half - 32]
          : ['standRight', part.x + half]
        const taken = clearings.some(
          ([l, t, r, b]) => x < r && x + 32 > l && at + course.top < b && at + 32 + course.top > t,
        )
        if (!taken) put(side, x, at)
      }
    }
    if (part.bend) {
      const out = along(part, 0.5)
      put(
        out.x < part.x ? 'left' : out.x > part.x ? 'right' : 'down',
        out.x - 12,
        out.y - course.top - 8,
      )
    }
  }
  const area = { left, width, from, rows: bottom }
  overlay(ctx, course, area, (x, y, s, across, bend) =>
    surface(mod(x, 8), mod(y, 8), s, across, bend, { line, finish, slots }),
  )
  return world
}
// A signboard on the outside of a bend.
function along({ x, y, heading, length, bend }, share) {
  const middle = heading + (bend * length * share) / radius
  const hub = { x: x + bend * radius * Math.cos(heading), y: y + bend * radius * Math.sin(heading) }
  const reach = radius + half + 18
  return { x: hub.x - bend * Math.cos(middle) * reach, y: hub.y - bend * Math.sin(middle) * reach }
}

/** The same course as a drawing, before anything is built. */
export function paintPlan(course, { left, width, line, finish, slots, from = 0 }) {
  const rows = Math.ceil((course.bottom - course.top) / 8) * 8
  const plan = canvas(width, rows - from),
    ctx = plan.getContext('2d')
  ctx.translate(-left, -from)
  graph(ctx, { left, right: left + width, from, rows })
  overlay(ctx, course, { left, width, from, rows }, (x, y, s, across) => {
    const n = Math.abs(across)
    return (
      markings(s, across, { line, finish, slots }) ??
      (n < 0.6 && s % 16 < 8
        ? [96, 120, 190]
        : n >= 36 && n < 37.2
          ? [128, 152, 220]
          : n >= half - 1.2 && n < half
            ? [70, 90, 156]
            : null)
    )
  })
  return plan
}
