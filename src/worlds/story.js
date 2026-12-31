import { $, all, motion } from '../shared.js'
import { clamp, ease, lerp } from '../math.js'
import { plan } from '../plan.js'
import { showGame } from '../games/shelf.js'
import { advance, bursting } from './tiles.js'
import { ideaWritten, pose, sign, tell } from './steps.js'
import { ask, fit, keep, notesOf, show } from './backdrop.js'
import { appear, linger } from './fades.js'
import { place, seen, settle } from './riders.js'
import * as walk from './walk/main.js'
import './worlds.css'
import './steps.css'

// The page is a platformer until a cartridge is picked. Then it is that game.
const shelf = all('.game').map((game) => game.dataset.rom)
const kinds = ['drive', 'sky', 'cup']
const imports = [
  () => import('./drive/main.js'),
  () => import('./sky/main.js'),
  () => import('./cup/main.js'),
]
const root = $('main')
const carts = all('.game button'),
  again = all('.again button')
const sections = all('.step'),
  names = sections.map((section) => section.dataset.step)
const live = $('.device .live'),
  handheld = live.getContext('2d', { alpha: false }),
  hud = $('#hud').getContext('2d', { alpha: false })
handheld.imageSmoothingEnabled = false

/** @type {any} */
let world = walk
let chosen = -1,
  look = null,
  asked = 0,
  offered = -1,
  arriving = '',
  told = ''
let shape, layout, reroute, wake
let view = { top: 0, bottom: 0 },
  reach = names.map(() => 0),
  clock = 0,
  playing = false
let stage = 0,
  was = 0,
  turned = 0,
  faded = 1

const games = [],
  loaded = []
const ready = (i) =>
  (games[i] ??= imports[i]()
    .then(async (game) => {
      await game.load()
      return (loaded[i] = game)
    })
    .catch((error) => {
      games[i] = null
      throw error
    }))
const theme = () => Number(root.dataset.sky ?? 0)
const lookOf = () => (world === walk ? theme() : (look ?? world.usual))
const name = () => kinds[chosen] ?? 'walk'

// First the sketch, then the game, then the game with the change she asked for.
const stages = ['sketch', 'first', 'second']
const burstTime = { idea: 1450, change: 910, cartridge: 1180 }
const due = (now, picked = chosen >= 0) => {
  if (reach[5] > (now === 2 ? 0.1 : 0.4)) return 2
  return now || reach[0] >= (picked ? ideaWritten : 0.66) ? 1 : 0
}
const pair = (sheets, stage) => [
  !stage && sheets.outline ? sheets.outline : sheets.top,
  sheets[stages[stage]],
]
/** Have a game ready to show before it is picked. */
async function warm(i) {
  try {
    const game = await ready(i)
    for (const sheet of pair(game.sheets(game.usual), due(0, true))) ask(kinds[i], sheet)
  } catch {
    // Picking it tries again.
  }
}
new IntersectionObserver(
  ([entry], watch) => {
    if (!entry.isIntersecting) return
    watch.disconnect()
    for (const i of shelf.keys()) void warm(i)
  },
  { threshold: 0.1 },
).observe($('.shelf'))

/** At rest, the page is drawn once more when a sheet is there. */
const redraw = (job) => motion.matches && void job.ready.then(() => job.canvas && wake())
/** Bring the page to where the world and the scroll have it. */
function reveal(duration, from = null) {
  const sheets = world.sheets(lookOf())
  const jobs = pair(sheets, stage).map((sheet) => ask(name(), sheet, true))
  const sketch = pair(sheets, 0).map((sheet) => ask(name(), sheet))
  show(jobs, duration, from && { from, layout, sketch })
  jobs.forEach(redraw)
  const own = Object.values(sheets).map((sheet) => ask(name(), sheet))
  const others = shelf.flatMap((_, i) => {
    const game = i !== chosen && loaded[i]
    return game ? pair(game.sheets(game.usual), 0).map((sheet) => ask(kinds[i], sheet)) : []
  })
  keep([...own, ...others])
}
/** Reveal the game when the idea is written, then show the requested change. */
function turn(next) {
  was = stage
  stage = next
  turned = clock
  faded = 0
  if (world === walk) reveal(700)
  else if (!was) reveal(burstTime.idea, carts[chosen])
  else reveal(burstTime.change, $('.card.change'))
}
/** Have the platformer painted under another sky, if it can be seen. */
export async function foresee(sky) {
  if (world !== walk || view.bottom < shape.top) return
  await Promise.all(pair(walk.sheets(sky), stage).map((sheet) => ask('walk', sheet, true).ready))
}
/** Follow the page to its new sky. */
export function recolor() {
  if (world !== walk) return
  tell(world.copy(theme()), world.looks)
  reveal(0)
}
export function fitStory(next, redrawn) {
  layout = next
  const { phone, pad, unit, zoom, sceneHeight, rise } = layout
  const { top, drawn, bottom, steps } = plan(phone)
  // Scenery keeps clear of the cards and of the shelf.
  const clearings = steps.map(([middle, tall, side]) => {
    const left = phone ? 24 : side ? 707 : 73
    return [left - 20, middle - tall / 2 - 16, left + (phone ? 362 : 520), middle + tall / 2 + 16]
  })
  clearings.push([phone ? 14 : 60, top, phone ? 376 : 880, drawn - 40])
  shape = {
    ...{ phone, pad, unit, top },
    clearings: clearings.map((box) => box.map((n) => n / unit)),
    width: layout.W / unit + 2 * pad,
    rows: Math.ceil((bottom - top) / unit / 8) * 8,
    drawn: (drawn - top) / unit,
  }
  sections.forEach((section, i) => {
    const [middle, , side] = steps[i]
    section.style.top = middle + 'px'
    section.classList.toggle('right', !phone && !!side)
  })
  if (!redrawn) return
  view = { top: scrollY / zoom - rise, bottom: scrollY / zoom - rise + sceneHeight }
  fit(shape)
  if (reroute) reveal(0)
}
/** Every stop of the way down the page, through the world it is now. */
export function stops(phone) {
  const { start, end } = plan(phone)
  return [...start, ...world.stops(phone), ...end]
}
export function begin(restart, draw) {
  reroute = restart
  wake = draw
  tell(world.copy(lookOf()), world.looks)
  if (linked() >= 0) void pick(linked())
  else reveal(0)
  window.addEventListener('hashchange', () => {
    if (linked() !== chosen) void pick(linked())
  })
}
const linked = () => shelf.indexOf(location.hash.slice(1))

const fade = 450
async function pick(i, from) {
  const turn = ++asked
  if (from && !motion.matches)
    from
      .querySelector('.cart')
      .animate([{ translate: 0 }, { translate: '0 14px', offset: 0.55 }, { translate: '0 8px' }], {
        ...{ duration: 260, easing: 'ease-out' },
      })
  let game
  try {
    game = i < 0 ? walk : await ready(i)
  } catch {
    return reveal(0)
  }
  const sheets = pair(game.sheets(i < 0 ? theme() : game.usual), due(0, i >= 0))
  await Promise.all(sheets.map((sheet) => ask(kinds[i] ?? 'walk', sheet, true).ready))
  if (turn === asked) enter(game, i, from)
}
const words = '.typing, .ask, .task, .look button, .device > img + img, .live'
function enter(game, i, from) {
  linger(drawn(), fade)
  if (look !== null) cover(world.usual)
  // The cartridges beside the handheld only move when it is filled or emptied.
  arriving = words + (chosen < 0 !== i < 0 ? ', .side' : '')
  world = game
  chosen = i
  look = null
  root.dataset.world = shelf[i] ?? ''
  carts.concat(again).forEach((cart, k) => cart.setAttribute('aria-pressed', String(k % 3 === i)))
  history.replaceState(null, '', i < 0 ? location.pathname + location.search : '#' + shelf[i])
  tell(world.copy(lookOf()), world.looks)
  sections.forEach((section, k) => sign(section, root.dataset.world, near(k) ? fade : 0))
  offered = -1
  live.hidden = i < 0
  if (i >= 0) showGame(i)
  stage = due(0)
  faded = 1
  reveal(burstTime.cartridge, from ?? carts[i] ?? $('.shelf'))
  reroute()
}
const drawn = () => [$('#level'), $('#avatar'), ...seen()].filter((canvas) => !canvas.hidden)
/** Everything drawn or told anew fades in with its world. */
function arrive() {
  for (const element of [...drawn(), $('#hud')]) appear(element, fade)
  sections.forEach((section, i) => {
    if (near(i)) section.querySelectorAll(arriving).forEach((element) => appear(element, fade))
  })
  arriving = ''
}
/** Some looks are also a label for the cartridge. */
function cover(i) {
  if (world.covers)
    for (const row of [carts, again]) row[chosen].querySelector('.cart img + img').src = world.covers[i]
}
function choose(i, button) {
  if (world === walk) return all('.pixels button')[i].click()
  look = i
  cover(i)
  tell(world.copy(i), world.looks)
  reveal(burstTime.change, button)
}
for (const row of [carts, again])
  row.forEach((button, i) => {
    button.onpointerenter = button.onfocus = () => void warm(i)
    button.onclick = () => pick(chosen === i ? -1 : i, button)
  })
all('.card.look button').forEach((button, i) => (button.onclick = () => choose(i, button)))

// With no cartridge in, the handheld offers each game in turn.
function paintHandheld(time) {
  if (world.screen) return world.screen(handheld, time)
  const turn = Math.floor(time / 2.4) % 3
  if (turn === offered) return
  offered = turn
  showGame(turn)
}
const travel = 300
export function paintStory(viewTop, time) {
  const { sceneHeight, phone } = layout
  const { steps, lead } = plan(phone)
  clock = time
  view = { top: viewTop, bottom: viewTop + sceneHeight }
  reach = steps.map(([middle]) => clamp((viewTop + lead * sceneHeight - middle) / travel, 0, 1))
  sections.forEach((section, i) => {
    if (near(i)) pose(section, reach[i], lookOf())
  })
  root.classList.toggle('near', viewTop > (phone ? 120 : 330))
  const open = chosen < 0 ? Math.floor(time / 1.6) % 4 : -1
  carts.forEach((cart, i) => cart.classList.toggle('open', i === open))
  const [play] = steps[4]
  playing = view.bottom > play - 360 && viewTop < play + 360
  if (playing) paintHandheld(time)
  if (faded < 1) faded = motion.matches ? 1 : ease(clamp((clock - turned) / 0.7, 0, 1))
  advance(time, view)
  const next = due(stage)
  if (next === stage) return
  const jobs = pair(world.sheets(lookOf()), next).map((sheet) => ask(name(), sheet))
  if (jobs.every((job) => job.canvas)) turn(next)
  else jobs.filter((job) => !job.canvas).forEach(redraw)
}
/** Whether a step is on the screen, or soon will be. */
const near = (i) => {
  const [middle] = plan(layout.phone).steps[i]
  return middle > view.top - 500 && middle < view.bottom + 500
}
/** How much of a stage has faded in. */
const there = (n) => lerp(Number(was >= n), Number(stage >= n), faded)
const built = (y) => (world === walk && y < plan(layout.phone).drawn ? 1 : there(1))
const changed = () => there(2)
/** Ledges and coins stay pencil lines until the game is there. */
export const sketched = (y) => (world === walk && y < plan(layout.phone).bottom ? 1 - built(y) : 0)
/** Whether something moves while the page is still. */
export const lively = () => bursting() || (playing && chosen >= 0) || faded < 1
/** How far above its middle she stands on what she rides, or 0 when only the ride is drawn. */
export const aboard = () => (layout.phone ? 0 : (world.aboard ?? 0))

export function drawStory(pen, { a, b, u }, time, { coins, walk: step }) {
  const { phone } = layout,
    { bottom } = plan(phone)
  const walking = a.s === undefined && b.s === undefined
  // On foot she has not mounted yet, or has long since finished.
  const s = walking ? (a.y > bottom - 300 ? 1e6 : 0) : lerp(a.s ?? b.s, b.s ?? a.s, u)
  const state = world.draw(pen, {
    ...{ s, time, walk: step, coins, layout, view, built, changed, phone, look: lookOf() },
    still: motion.matches,
    place: (...rider) => place(layout, ...rider),
    notes: (part) => notesOf(name(), world.sheets(lookOf())[part]),
    reach: Object.fromEntries(names.map((name, i) => [name, reach[i]])),
  })
  settle()
  if (arriving) arrive()
  root.classList.toggle(
    'racing',
    state.shown && view.top > (phone ? 500 : 700) && view.top < bottom - 420,
  )
  const key = JSON.stringify([chosen, { ...state, shown: 0 }])
  if (key === told) return
  told = key
  world.hud(hud, state)
}
