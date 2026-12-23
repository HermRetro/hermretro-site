import { $, all, motion } from './shared.js'
import { clamp, lerp } from './math.js'
import { measure } from './layout.ts'
import { makeRoute } from './route.js'
import { pixels } from './pixels.js'
import { tint } from './scene/palette.js'
import { sunset } from './scene/sunset.js'
import { scenery, atmosphere, touch } from './scene/world.js'
import { prepare } from './scene/layers.js'
import { coinsArt } from './scene/coins.js'
import { setupAmbience, mix, rest, coinSound, beaconSound } from './scene/ambience.js'
import { idleUpdate, drawGirl } from './character/girl.js'
import { setupInstall } from './install.js'
import { setupStudio } from './studio.js'
import { setupTour } from './tour.js'
import { setupGames, takeOver } from './games/shelf.js'
import { player, gameFrame } from './games/player.js'

const root = $('main'),
  layer = $('#level'),
  pen = layer.getContext('2d')
let layout,
  path,
  theme = 0,
  shade = tint(theme),
  manual = null,
  progress = 0
let t = 0,
  tm = 0,
  walk = 0,
  dir = 0,
  landing = 0,
  beacon = 0,
  dust = []

function fit() {
  const saved = path?.pose(t),
    collected = path?.coins.filter((c) => c.got).length ?? 0
  const previous = layout
  layout = measure(document.documentElement.clientWidth, innerHeight, devicePixelRatio || 1)
  const { W, H, phone, zoom, sceneHeight, rise, pad, unit, stageWidth: width } = layout
  tour.layout(phone)
  root.classList.toggle('phone', phone)
  root.classList.toggle('compact', !phone && zoom < 0.73)
  root.classList.toggle('small', phone && sceneHeight < 688)
  $('#spacer').style.height = Math.ceil((H + rise) * zoom) + 'px'
  const style = $('article').style
  style.height = H + 'px'
  style.top = rise * zoom + 'px'
  style.left = (width - W * zoom) / 2 + 'px'
  style.transform = 'scale(' + zoom + ')'
  // Keep hit areas at least 24 CSS pixels after the artwork scales down.
  style.setProperty('--target', Math.ceil(25 / zoom) + 'px')
  style.setProperty('--wing', pad * unit + 'px')
  style.setProperty('--rise', rise + 'px')
  layer.width = W / unit + 2 * pad
  // Keep the moving layer close to the viewport size, even on the long phone route.
  layer.height = Math.ceil(sceneHeight / unit) + 52
  layer.style.height = unit * layer.height + 'px'
  pen.imageSmoothingEnabled = false
  const redraw = previous?.phone !== phone || previous.pad !== pad
  if (redraw || previous.rise !== rise) sunset(layout, theme)
  if (redraw) scenery(layout, theme)
  path = makeRoute(layout)
  if (saved) {
    const { route, coins } = path
    const j = Math.min(route.length - 1, saved.b.i)
    t = lerp(route[j - 1].t, route[j].t, saved.u)
    coins.forEach((c, i) => (c.got = i < collected))
    const limit = document.documentElement.scrollHeight - innerHeight
    // Mobile browser bars change height mid-scroll. Keep the same ground under the visitor.
    if (previous.stageWidth === width && previous.zoom === zoom && progress < 1) {
      if (scrollY > 0) window.scrollBy(0, (rise - previous.rise) * zoom)
    } else window.scrollTo(0, progress * limit)
  }
  dust = []
  if (motion.matches) tick(0)
  else paint()
}

function burst(x, y, land = false) {
  if (motion.matches) return
  const { S } = layout
  if (land) {
    for (let i = 0; i < 6; i++) {
      dust.push({
        x: x + S * (i % 2 ? 3 : -3),
        y,
        dx: (i % 2 ? 1 : -1) * S * (14 + i * 4),
        dy: -S * (17 + i * 3),
        c: shade(i % 3 ? '#e6aa86' : '#ffe1ad'),
        age: 0,
        life: 0.14 + i * 0.023,
      })
    }
    return
  }

  const colors = ['#fff9d7', '#ffd968', '#ff9851', '#fce59d']
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10,
      d = 43 * (1 + Math.random())
    dust.push({
      x,
      y,
      dx: d * Math.cos(a),
      dy: d * Math.sin(a) - 30,
      c: colors[i % 4],
      age: 0,
      life: 0.38,
    })
  }
}

function paint() {
  const { zoom, phone, rise, sceneHeight, S, unit, pad } = layout
  const { coins, platforms, pose } = path
  const top = scrollY / zoom - rise,
    bottom = top + sceneHeight,
    p = pose(t)
  const offset = Math.floor(top / unit) - 26
  layer.style.top = offset * unit + 'px'
  pen.setTransform(1, 0, 0, 1, pad, -offset)
  pen.clearRect(-pad, offset, layer.width, layer.height)
  atmosphere(top, tm, pen, layout, beacon)
  const rect = pixels(pen, unit)
  for (const v of platforms) {
    const x = v.x - v.pw / 2,
      w = v.pw,
      y = v.y
    if (y < top - 36 || y > bottom) continue
    const ledge = (color, left, row, width, height) =>
      rect(shade(color), x + left * unit, y + row * unit, width * unit, height * unit)
    const across = Math.round(w / unit)
    ledge('#10152c', 0, 0, across, 8)
    ledge('#56527a', 1, 1, across - 2, 5)
    ledge('#ffd194', 0, 0, across, 1)
    ledge('#ad7674', 1, 1, across - 2, 1)
    for (let i = 3; i < across - 4; i += 7) {
      ledge('#34304f', i, 3, 2, 2)
      ledge('#afa0b3', i, 3, 1, 1)
    }
    for (const i of [2, across - 5]) {
      ledge('#383857', i, 7, 3, 2)
      ledge('#282b49', i + 1, 9, 1, 2)
    }
  }

  for (const c of coins) {
    if (c.got) continue
    if (c.y < top - 24 || c.y > bottom + 24) continue
    const im = coinsArt[[0, 0, 0, 1, 2, 3, 0, 0][Math.floor(tm * 8 + c.phase * 0.86) % 8]],
      z = phone ? 1.5 : 2.5
    pen.drawImage(
      im,
      Math.round((c.x - 6 * z) / unit),
      Math.round((c.y - 8 * z + Math.sin(tm * 3 + c.phase) * 2) / unit),
      (12 * z) / unit,
      (16 * z) / unit,
    )
  }

  if (!walk || !p.jump) rect('#090e2266', p.x - 8 * S, p.y - 2, S * 16, 4)
  drawGirl(p, layout, walk, dir, landing, tm)
  for (const a of dust) {
    pen.globalAlpha = clamp(1 - a.age / a.life, 0, 1)
    rect(a.c, a.x, a.y, 2 * S, 2 * S)
  }
  pen.globalAlpha = 1
}
function changeSky(i) {
  theme = i
  shade = tint(theme)
  root.dataset.sky = String(theme)
  root.style.setProperty('--night', shade('#171b39'))
  sunset(layout, theme)
  scenery(layout, theme)
  paint()
}
// A section link can request a specific landing.
// Match in scene coordinates so resizing the phone browser bar keeps it in place.
function preferredStop(viewTop) {
  if (!manual) return
  if (Math.abs(viewTop - manual.top) * layout.zoom <= 1) {
    manual.pending = false
    return manual.index
  }
  if (!manual.pending) manual = null
}
function tick(dt) {
  if (player.open) {
    gameFrame(dt)
    return
  }
  const { finish, zoom, rise } = layout
  const { route, coins, nearest, total, pose, followStep } = path
  const y = clamp(scrollY / zoom, 0, finish),
    prev = t,
    goal = nearest(y, preferredStop(y - rise))
  const reduce = motion.matches
  let target = route[goal].t
  const here = pose(t)
  // Finish an airborne jump before reversing direction.
  if (!reduce && here.jump && here.u > 0.00001 && here.u < 0.99999 && walk * (target - t) < 0)
    target = walk > 0 ? here.b.t : here.a.t
  t = reduce ? target : t + followStep(dt, y - rise, target, t)
  const p = pose(t)
  walk = Math.abs(t - prev) > 1e-7 ? Math.sign(t - prev) : 0
  if (walk) {
    const dx = p.b.x - p.a.x
    if (dx) dir = dx * walk < 0 ? 1 : 0
    for (const c of coins)
      if (!c.got && c.t >= Math.min(t, prev) && c.t <= Math.max(t, prev)) {
        c.got = true
        burst(c.x, c.y)
        coinSound()
      }
    for (const v of route)
      if ((walk > 0 && prev < v.t && t >= v.t) || (walk < 0 && prev > v.t && t <= v.t)) {
        if (walk > 0 ? v.curve : route[v.i + 1]?.curve) {
          landing = 0.09
          burst(v.x, v.y - 3, true)
        }
      }
    if (t >= total) dir = 0
  }
  if (!beacon && t >= total) beaconSound()
  if (beacon || t >= total) beacon = reduce ? 1 : Math.min(1, beacon + dt * 1.6)
  if (reduce) {
    walk = 0
    landing = 0
  }
  landing = Math.max(0, landing - dt)
  if (!reduce) tm += dt
  idleUpdate(dt, walk, t >= total, tm, p.y === route[5].y && tour.playing())
  for (const a of dust) {
    a.age += dt
    a.dy += dt * 310
    a.x += a.dx * dt
    a.y += a.dy * dt
  }
  dust = dust.filter((a) => a.age < a.life)

  paint()
  mix(progress)
}
setupGames()
setupStudio()
setupAmbience()
const tour = setupTour(takeOver)
window.addEventListener(
  'scroll',
  () => {
    schedule()
    progress = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1)
  },
  { passive: true },
)
setupInstall()
all('.close').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
all('dialog').forEach(
  (d) =>
    (d.onclick = (e) => {
      if (e.target === d && e.target !== player) d.close()
    }),
)
all('.pixels button').forEach(
  (b, i) =>
    (b.onclick = () => {
      all('.pixels button').forEach((k) => k.setAttribute('aria-pressed', b === k))
      if (motion.matches || !document.startViewTransition) changeSky(i)
      else document.startViewTransition(() => changeSky(i)).ready.catch(() => {})
    }),
)
all('[data-link]').forEach(
  (b) =>
    (b.onclick = () => {
      const [n, target] = { home: [0, '.nav'], studio: [5, '#E h2'], games: [19, '.shelf h2'] }[
        b.dataset.link
      ]
      $(target).focus({ preventScroll: true })
      const top = path.route[n].scroll
      manual = { index: n, top: top - layout.rise, pending: true }
      window.scrollTo({
        top: top * layout.zoom,
        behavior: motion.matches ? 'instant' : 'smooth',
      })
    }),
)

$('#spacer').addEventListener('click', ({ target, clientX, clientY }) => {
  if (target.closest('button, a, input, .window, #work')) return
  const { zoom, rise, W, stageWidth } = layout
  touch((clientX - (stageWidth - W * zoom) / 2) / zoom, (clientY + scrollY) / zoom - rise, tm)
  wake()
})

fit()
root.classList.add('ready')
window.addEventListener('resize', fit)
motion.addEventListener('change', () => {
  dust = []
  wake()
})

// No animation callbacks while hidden, reading a dialog or at rest with reduced motion.
let last = null
let lastScroll = -1
let scheduled = false
function schedule() {
  if (scheduled || document.hidden) return
  scheduled = true
  requestAnimationFrame(loop)
}
function wake() {
  last = null
  rest()
  schedule()
}
const dialogs = new MutationObserver(wake)
for (const dialog of all('dialog')) dialogs.observe(dialog, { attributeFilter: ['open'] })
document.addEventListener('visibilitychange', wake)
document.addEventListener('fullscreenchange', wake)

function loop(ms) {
  scheduled = false
  if (document.hidden || $('#install').open || $('#studio-view').open || document.fullscreenElement)
    return
  const dt = last === null ? 0 : Math.min(0.06, (ms - last) / 1000)
  const scrolling = lastScroll !== scrollY
  const interval = player.open || walk || scrolling ? 0.014 : 0.032
  if (last === null || dt >= interval || (scrolling && motion.matches)) {
    last = ms
    lastScroll = scrollY
    tick(dt)
    if (!walk && !scrolling) prepare()
  }
  if (!motion.matches || player.open) schedule()
}
schedule()
