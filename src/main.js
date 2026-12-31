import { $, all, motion } from './shared.js'
import { clamp, lerp } from './math.js'
import { plan } from './plan.js'
import { measure } from './layout.ts'
import { makeRoute } from './route.js'
import { pixels } from './pixels.js'
import { tint } from './scene/palette.js'
import { sunset } from './scene/sunset.js'
import { scenery, atmosphere, touch } from './scene/world.js'
import { prepare } from './scene/layers.js'
import { drawLedge, drawCoin } from './scene/pieces.js'
import { setupAmbience, mix, rest, coinSound, beaconSound } from './scene/ambience.js'
import { idleUpdate, drawGirl } from './character/girl.js'
import { setupInstall } from './install.js'
import * as story from './worlds/story.js'
import { setupGames } from './games/shelf.js'
import { player, gameFrame } from './games/player.js'

const root = $('main'),
  install = $('#install'),
  layer = $('#level'),
  avatar = $('#avatar'),
  pen = layer.getContext('2d')
let layout,
  path,
  theme = 0,
  shade = tint(theme),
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
  path = makeRoute(layout, story.stops(phone))
  story.fitStory(layout, redraw)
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
  const { zoom, rise, sceneHeight, S, unit, pad } = layout
  const { coins, platforms, pose } = path
  const top = scrollY / zoom - rise,
    bottom = top + sceneHeight,
    p = pose(t)
  const offset = Math.floor(top / unit) - 26
  layer.style.top = offset * unit + 'px'
  pen.setTransform(1, 0, 0, 1, pad, -offset)
  pen.clearRect(-pad, offset, layer.width, layer.height)
  atmosphere(top, tm, pen, layout, beacon)
  story.paintStory(top, motion.matches ? 0 : tm)
  const rect = pixels(pen, unit)
  // Outline a piece as far as it is still a sketch. Returns whether to draw it as well.
  const outlined = (y, ...box) => {
    const rough = story.sketched(y)
    pen.globalAlpha = rough
    if (rough) sketch(...box)
    pen.globalAlpha = 1 - rough
    return rough < 1
  }
  for (const v of platforms) {
    if (v.y <= top - 36 || v.y >= bottom) continue
    if (outlined(v.y, v.x - v.pw / 2, v.y, v.pw, 20)) drawLedge(pen, v, unit, shade)
  }
  pen.globalAlpha = 1
  for (const c of coins) {
    if (c.got || c.y <= top - 24 || c.y >= bottom + 24) continue
    if (outlined(c.y, c.x - 12, c.y - 16, 24, 32)) drawCoin(pen, c, tm, layout)
  }
  pen.globalAlpha = 1

  story.drawStory(pen, p, motion.matches ? 1e6 : tm, { coins, walk })
  const riding = p.b.s !== undefined && (p.a.s !== undefined || p.u > 0.999)
  const aboard = riding && story.aboard()
  avatar.hidden = riding && !aboard
  if (aboard) return drawGirl({ ...p, y: p.y + aboard, jump: 1, dy: 0 }, layout, 1, dir, landing, tm)
  if (riding) return
  if (!walk || !p.jump) rect('#090e2266', p.x - 8 * S, p.y - 2, S * 16, 4)
  drawGirl(p, layout, walk, dir, landing, tm)
  for (const a of dust) {
    pen.globalAlpha = clamp(1 - a.age / a.life, 0, 1)
    rect(a.c, a.x, a.y, 2 * S, 2 * S)
  }
  pen.globalAlpha = 1
}
function sketch(x, y, w, h) {
  const { unit } = layout
  pen.strokeStyle = '#8098dc'
  pen.strokeRect(...[x, y, w, h].map((n, i) => Math.round(n / unit) + (i < 2 ? 0.5 : -1)))
}
function changeSky(i) {
  theme = i
  shade = tint(theme)
  root.dataset.sky = String(theme)
  root.style.setProperty('--night', shade('#171b39'))
  sunset(layout, theme)
  scenery(layout, theme)
  story.recolor()
  paint()
}
function tick(dt) {
  if (player.open) {
    gameFrame(dt)
    return
  }
  const { finish, zoom, rise } = layout
  const { route, coins, goal, total, pose, followStep } = path
  const y = clamp(scrollY / zoom, 0, finish),
    prev = t
  const reduce = motion.matches
  let target = goal(y)
  const here = pose(t)
  // Finish an airborne jump before reversing direction.
  if (!reduce && here.jump && here.u > 0.00001 && here.u < 0.99999 && walk * (target - t) < 0)
    target = walk > 0 ? here.b.t : here.a.t
  t = reduce ? target : t + followStep(dt, y - rise, target, t, here)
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
  idleUpdate(dt, walk, t >= total, tm)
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
setupAmbience()
window.addEventListener(
  'scroll',
  () => {
    schedule()
    progress = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1)
  },
  { passive: true },
)
if (!import.meta.env.COMING_SOON) setupInstall()
all('.close').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
all('dialog').forEach(
  (d) =>
    (d.onclick = (e) => {
      if (e.target === d && e.target !== player) d.close()
    }),
)
all('.pixels button').forEach(
  (b, i) =>
    (b.onclick = async () => {
      all('.pixels button').forEach((k) => k.setAttribute('aria-pressed', b === k))
      await story.foresee(i)
      if (b.getAttribute('aria-pressed') !== 'true') return
      if (motion.matches || !document.startViewTransition) changeSky(i)
      else document.startViewTransition(() => changeSky(i)).ready.catch(() => {})
    }),
)
const headings = { home: '.nav', games: '.shelf h2', studio: '.step h2' }
all('[data-link]').forEach(
  (b) =>
    (b.onclick = () => {
      const { link } = b.dataset
      $(headings[link]).focus({ preventScroll: true })
      const top = plan(layout.phone).links[link]
      window.scrollTo({
        top: top && (top + layout.rise) * layout.zoom,
        behavior: motion.matches ? 'instant' : 'smooth',
      })
    }),
)
// The way around the page follows once the opening has scrolled off.
new IntersectionObserver(([entry]) =>
  $('.bar').classList.toggle('shown', !entry.isIntersecting),
).observe($('.copy .row'))

$('#spacer').addEventListener('click', ({ target, clientX, clientY }) => {
  if (target.closest('button, a, .step')) return
  const { zoom, rise, W, stageWidth } = layout
  touch((clientX - (stageWidth - W * zoom) / 2) / zoom, (clientY + scrollY) / zoom - rise, tm)
  wake()
})

fit()
// Take the way through a newly picked world, from where the page is now.
story.begin(() => {
  path = makeRoute(layout, story.stops(layout.phone))
  t = path.goal(clamp(scrollY / layout.zoom, 0, layout.finish))
  walk = 0
  dust = []
  wake()
}, wake)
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

function loop(ms) {
  scheduled = false
  if (document.hidden || install?.open) return
  const dt = last === null ? 0 : Math.min(0.06, (ms - last) / 1000)
  const scrolling = lastScroll !== scrollY
  // Moving things keep up with the screen, or they shake against the scrolling page.
  const moving = !player.open && (walk || scrolling)
  const interval = moving ? 0 : player.open || story.lively() ? 0.014 : 0.032
  if (last === null || dt >= interval || (scrolling && motion.matches)) {
    last = ms
    lastScroll = scrollY
    tick(dt)
    if (!walk && !scrolling) prepare()
  }
  if (!motion.matches || player.open) schedule()
}
schedule()
