import { $, all, motion } from '../shared.js'
import { lerp, clamp } from '../math.js'
import { pixels } from '../pixels.js'
const stages = all('.game')
export const player = $('#player'),
  gameCanvas = $('#player canvas'),
  pond = $('#pond')
const palette = [
  ['#b6ebf4', '#519dc3', '#327ba1', '#fff5b2'],
  ['#f4b178', '#a45269', '#844563', '#ffdf9e'],
  ['#1c254f', '#111638', '#283267', '#92a8dc'],
]
let style = 1,
  step = 1,
  gameId = 0,
  game = null
const pads = [
  [23, 103],
  [63, 86],
  [38, 65],
  [85, 51],
  [130, 43],
]
function frog(ctx, x, y, air) {
  const f = pixels(ctx)
  f('#192838', x - 5, y - 5, 11, 6)
  f('#192838', x - 4, y - 7, 3, 3)
  f('#192838', x + 2, y - 7, 3, 3)
  f('#9ccb5b', x - 4, y - 4, 9, 4)
  f('#ddf19d', x - 2, y - 2, 5, 2)
  for (const side of [-1, 1]) {
    f('#ecffbf', x + 3 * side - 1, y - 6, 2, 2)
    f('#263344', x + 3 * side, y - 6)
    f('#79b94e', x + (air ? 6 : 4) * side - 1, y - 1, 3, 2)
  }
}
function pondArt(el, time, mode, pawn) {
  const ctx = el.getContext('2d'),
    f = pixels(ctx),
    [air, water, shade, light] = palette[style]
  f(air, 0, 0, 160, 144)
  f(water, 0, 36, 160, 108)
  for (let i = 0; i < 55; i++) {
    f(shade, ((i * 73 + Math.floor(time * 3)) % 175) - 9, 38 + ((i * 41) % 106), 4 + (i % 8))
    if (i < 18) f(light, (i * 71) % 160, (i * 61) % 29, style === 2 ? 1 : 5 + (i % 10))
  }
  for (let y = -11; y <= 11; y++) {
    let w = Math.floor(Math.sqrt(121 - y * y))
    f(light, 105 - w, 21 + y, 2 * w + 1)
  }
  for (let i = 0; i < 40; i++) {
    const h = Math.sin(i * 0.8) * 3 + 6
    f(shade, i * 4, 36 - h, 4, h)
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = pads[i]
    if (mode === 0 && i > 0)
      for (let j = 0; j < 10; j += 2)
        f('#feebbd', lerp(x, pads[i - 1][0], j / 10), lerp(y, pads[i - 1][1], j / 10), 2, 2)
    f('#152940', x - 10, y - 1, 21, 5)
    f('#254845', x - 8, y - 3, 17, 8)
    f('#4e9955', x - 9, y - 2, 19, 5)
    f('#acd475', x - 6, y - 3, 12)
    f(water, x + 5, y, 5, 2)
    f('#c4dda0', x - 5, y - 2, 3)
    if (mode === 0) {
      ctx.fillStyle = '#171932'
      ctx.font = 'bold 8px monospace'
      ctx.fillText(i + 1, x - 2, y - 7)
    }
  }
  f('#362940', 129, 20, 2, 23)
  f('#ffefd0', 122, 18, 16, 11)
  for (let j = 0; j < 7; j++) {
    f('#89575e', 123 + j, 19 + j * 0.65)
    f('#89575e', 136 - j, 19 + j * 0.65)
  }
  if (mode === 0) return
  let x = 23,
    y = 102,
    u = 0
  if (pawn) {
    let i = pawn.points
    u = pawn.progress
    const a = pads[i],
      b = pads[Math.min(4, i + 1)]
    x = lerp(a[0], b[0], u)
    y = lerp(a[1], b[1], u) - u * (1 - u) * 59
  } else if (mode === 2) {
    const a = time % 5,
      i = Math.floor(a)
    u = i === 4 ? 0 : clamp((a - i) * 1.6, 0, 1)
    x = lerp(pads[i][0], pads[Math.min(i + 1, 4)][0], u)
    y = lerp(pads[i][1], pads[Math.min(i + 1, 4)][1], u) - u * (1 - u) * 59
  }
  frog(ctx, x, y - 2, u > 0 && u < 1)
}
export function gameFrame(dt) {
  if (!player.open || !game) return
  const g = game,
    ctx = gameCanvas.getContext('2d'),
    f = pixels(ctx)
  if (!g.done) g.age += dt
  if (g.id === 0) {
    if (g.progress) {
      g.progress += dt * 2.7
      if (g.progress >= 1) {
        g.progress = 0
        g.points++
        g.dir = Math.sign((pads[g.points + 1]?.[0] || 0) - pads[g.points][0])
      }
    }
    pondArt(gameCanvas, g.age, 2, g)
  } else {
    const sea = g.id === 1
    f(sea ? '#131d3e' : '#081a20', 0, 0, 160, 144)
    for (let j = 0; j < 65; j++) f(j % 6 ? '#4e5276' : '#fce7a7', (j * 73) % 160, (j * 53) % 110)
    if (sea) {
      f('#3a4971', 0, 66, 160, 78)
      for (let i = 0; i < 22; i++) f('#8da3b4', (i * 43 + g.age * 5) % 160, 69 + ((i * 17) % 74), 8)
      f('#101936', 9, 37, 16, 41)
      f('#ed9a63', 12, 43, 10, 24)
      f('#ffe5aa', 12, 33, 10, 7)
      for (let j = 0; j < 115; j++) {
        ctx.globalAlpha = 0.4 * (1 - j / 115)
        f('#ffd589', 22 + j, 34 + j * 0.2 * sinTime(g.age), 1, 4 + j * 0.12)
      }
      ctx.globalAlpha = 1
      f('#ffcc87', g.x - 11, 122, 23, 4)
      f('#f5edcb', g.x - 5, 117, 10, 5)
      f('#16203a', g.x - 9, 126, 19, 3)
      f('#fff0c6', g.drop, g.y, 11, 8)
      f('#bd7562', g.drop + 2, g.y + 2, 7, 2)
      if (!g.done) {
        g.y += dt * (36 + g.points * 5)
        if (g.y > 114 && Math.abs(g.x - g.drop - 5) < 16) {
          g.points++
          g.y = 16
          g.drop = 30 + Math.floor(Math.random() * 112)
        } else if (g.y > 144) g.done = 'Missed!'
      }
    } else {
      for (let i = 0; i < 19; i++) {
        const x = i * 9,
          h = 18 + 14 * sinTime(i * 3.9)
        f('#173d38', x, 144 - h, 5, h)
        f('#316653', x + 1, 144 - h, 2, 11)
      }
      const goal = [88, 32, 118, 55][Math.min(3, g.points)]
      f('#335c56', 10, 81, 140, 3)
      f('#c6fca2', goal - 8, 70, 16, 25)
      f('#15382e', goal - 6, 72, 12, 21)
      if (!g.done) g.x = 80 + Math.round(66 * sinTime(g.age * (1.5 + g.points * 0.22)))
      f('#fce9a4', g.x - 1, 65, 3, 35)
      for (let i = 0; i < 30; i++) f('#79da94', 20 + i * 4, 46 - 8 * sinTime(i * 0.89 + g.age * 5), 3, 3)
    }
  }
  if (g.points === 4) g.done = ['Delivered!', 'Mail saved!', 'Signal found!'][g.id]
  ctx.fillStyle = '#10152b'
  ctx.fillRect(0, 0, 160, 14)
  ctx.fillStyle = '#ffeac7'
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(['FROG POST', 'CATCH THE MAIL', 'TUNE THE SIGNAL'][g.id] + '  ' + g.points + '/4', 80, 10)
  if (g.done) {
    f('#0d132edb', 0, 56, 160, 31)
    ctx.fillStyle = '#ffdf97'
    ctx.font = 'bold 13px monospace'
    ctx.fillText(g.done, 80, 76)
  }
  $('#action').textContent = g.done
    ? 'Replay'
    : g.id === 0
      ? g.dir === 1
        ? 'Jump →'
        : '← Jump'
      : g.id === 1
        ? 'Restart'
        : 'Lock'
}
function sinTime(x) {
  return Math.sin(x)
}
function startGame(id) {
  game = { id, age: 0, x: 80, y: 18, points: 0, progress: 0, dir: 1, drop: 73 }
  $('#player h3').textContent = stages[id].textContent
  all('.controls button:not(#action)').forEach((b) => (b.hidden = id === 2))
  if (!player.open) player.showModal()
  gameFrame(0)
}
function input(side) {
  if (!player.open) return
  const g = game
  if (g.done) {
    startGame(g.id)
    return
  }
  if (g.id === 0 && !g.progress) {
    if (!side || side === g.dir) g.progress = 0.001
    else g.done = 'Splash!'
  } else if (g.id === 1) {
    if (!side) startGame(1)
    else g.x = clamp(g.x + side * 14, 12, 148)
  } else if (g.id === 2 && !side) {
    if (Math.abs(g.x - [88, 32, 118, 55][g.points]) <= 9) g.points++
    else g.done = 'Signal lost'
  }
}
all('.controls button').forEach((b, i) => (b.onclick = () => input(i - 1)))
document.addEventListener('keydown', (e) => {
  if (!player.open) return
  const key = { ArrowLeft: -1, ArrowRight: 1, ' ': 0, Enter: 0 }[e.key]
  if (key !== undefined) {
    e.preventDefault()
    if (!e.repeat || game.id === 1) input(key)
  }
})

function insertCart(index) {
  const device = $('.device'),
    screen = device.querySelector('img+img')
  if (motion.matches) return
  const img = stages[index].querySelector('.cart').cloneNode(true)
  img.style.cssText = 'position:absolute;left:39%;width:22%;top:4%;pointer-events:none;z-index:-1'
  device.append(img)
  img.animate(
    [
      { transform: 'translateY(-65%)', opacity: 0 },
      { transform: 'translateY(-56%)', opacity: 1, offset: 0.4 },
      { transform: 'translateY(5%)', opacity: 1 },
    ],
    { duration: 520, easing: 'ease-in-out' },
  ).onfinish = () => img.remove()
  screen.animate(
    [
      { filter: 'brightness(.04)' },
      { filter: 'brightness(.04)', offset: 0.57 },
      { filter: 'brightness(1.32)', offset: 0.73 },
      { filter: 'brightness(1)' },
    ],
    { duration: 660 },
  )
}
function pick(index) {
  gameId = (index + 3) % 3
  stages.forEach((b, i) => {
    b.className = 'game ' + (i === gameId ? 'active' : i === (gameId + 1) % 3 ? 'next' : 'prev')
    b.setAttribute('aria-pressed', i === gameId)
  })
  $('.device img+img').src = stages[gameId].querySelector('img+img').src
  $('.tray').replaceChildren(stages[gameId].querySelector('.cart').cloneNode(true))
  $('.label b').textContent = stages[gameId].textContent
}
function art(i) {
  style = i
  all('.styles button').forEach((b, j) => {
    b.classList.toggle('select', j === i)
    b.setAttribute('aria-pressed', j === i)
  })
  const src = all('#colors img')[i].src
  $('.result .cart img+img').src = src
  $('.game img+img').src = src
  pick(0)
  pondArt(pond, 0, step)
}
function setStep(i) {
  step = i
  all('.steps button').forEach((b, j) => {
    b.classList.toggle('on', i === j)
    b.setAttribute('aria-pressed', i === j)
  })
  $('#try').hidden = i !== 2
  pondArt(pond, 0, step)
}
export function setupGames(onPick) {
  all('.steps button').forEach((b, i) => (b.onclick = () => setStep(i)))
  all('.styles button').forEach((b, i) => (b.onclick = () => art(i)))
  all('.skin').forEach(
    (b) =>
      (b.onclick = () => {
        all('.skin').forEach((k) => k.setAttribute('aria-pressed', b === k))
        $('.device img').src = b.querySelector('img').src
      }),
  )
  stages.forEach(
    (b, i) =>
      (b.onclick = () => {
        pick(i)
        onPick(i)
      }),
  )
  all('.label button').forEach((b, i) => (b.onclick = () => pick(gameId + (i ? 1 : -1))))
  let startX
  $('.picks').addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true })
  $('.picks').addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].clientX - startX
      if (Math.abs(dx) > 40) pick(gameId + (dx < 0 ? 1 : -1))
    },
    { passive: true },
  )
  all('.launch').forEach((b) => (b.onclick = () => startGame(gameId)))
  $('#try').onclick = () => startGame(0)
  art(1)
  setStep(1)
  const arrival = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      insertCart(gameId)
      arrival.disconnect()
    },
    { threshold: 0.45 },
  )
  arrival.observe($('.device'))
}
export function drawPond(time) {
  pondArt(pond, time, step)
}
