import { sprite } from '../pixels.js'
import portrait from '../character/portrait.json'

const colors = { K: '#000', W: '#fff' }
// The seated pose from World 4-04, drawn in the portrait's two-pixel cells.
// Her hands rest on her knees. The last four rows hang below the seat.
const hair = sprite(['......WWWWWWWWWWWKKW.WWW...'], colors)
const lap = sprite(
  [
    '..........WKWWWWWWKW.......',
    '......WWWWWKKKKKKKW........',
    '.....WKKKKKKKKKKKKKW.......',
    '..WWWKWWKKKKKKKKKKKKW......',
    '.WKKKKWWKKKKWKKKKKKKKW.....',
    'WKWWWWKKWWWWKWKKKKKKKW.....',
    'WKWWWWWWWWWWKWKKKKWKKW.....',
    'WKWWKKKKKKKKWKKKKKKKW......',
    'WKWWKWWWWWWWWWWWWWWW.......',
    'WKWWKWWWKW.................',
    'WKKKKWKKKW.................',
    'WKKKKWKKKW.................',
    '.WWWWWWWW..................',
  ],
  colors,
)

function head(eyes) {
  const rows = portrait.slice(0, 44).map((row) => [...row])
  // The homepage idle's tiny mouth, blink and smile.
  rows[32][16] = rows[32][17] = rows[33][16] = rows[33][17] = 'K'
  if (eyes === 'closed') {
    for (let y = 24; y < 30; y++) rows[y].fill('W', 12, 26)
    for (const x of [12, 20]) rows[27].fill('K', x, x + 5)
  }
  if (eyes === 'up') {
    for (const x of [12, 20]) {
      for (const y of [22, 23]) rows[y].fill('K', x, x + 4)
      for (const y of [28, 29]) rows[y].fill('W', x, x + 4)
    }
    rows[32][16] = rows[32][17] = 'W'
    rows[32][15] = rows[32][18] = 'K'
  }
  return sprite(rows, colors)
}
const open = head('open'),
  blink = head('closed'),
  up = head('up')

// As on the homepage, every portrait pixel occupies a whole number of device
// pixels. Only her anchor is on the landscape grid. Never resample her face.
export function girl(layer, { w, h, floor, fire }) {
  const dpr = devicePixelRatio
  const dx = (layer.parentElement.clientWidth * dpr) / w
  const dy = (layer.parentElement.clientHeight * dpr) / h
  const scale = Math.max(1, Math.round(dy * 0.65))
  const x = fire - 14 - Math.round((30 * scale) / dx)
  const seat = floor - Math.round((8 * scale) / dy)
  layer.width = 54 * scale
  layer.height = 74 * scale
  layer.style.width = layer.width / dpr + 'px'
  layer.style.height = layer.height / dpr + 'px'
  layer.style.left = (Math.round(x * dx) - 24 * scale) / dpr + 'px'
  layer.style.top = (Math.round(floor * dy) - layer.height) / dpr + 'px'
  const ctx = layer.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.setTransform(-scale, 0, 0, scale, layer.width, 0)
  let previous, offset
  function draw(time) {
    const visit = time % 16
    const watching = visit > 3.5 && visit < 7.1
    const eyes = time % 3.7 > 3.56 ? blink : watching ? up : open
    const lift = watching ? 2 : Math.sin(time * 2.7) > 0.3 ? 1 : 0
    if (eyes === previous && lift === offset) return
    previous = eyes
    offset = lift
    ctx.clearRect(0, 0, 54, 74)
    ctx.drawImage(lap, 0, 48, 54, 26)
    ctx.fillStyle = '#fff'
    ctx.fillRect(20, 48 - lift, 20, lift)
    ctx.fillStyle = '#000'
    ctx.fillRect(22, 48 - lift, 16, lift)
    ctx.drawImage(hair, 0, 46 - lift, 54, 2)
    ctx.drawImage(eyes, 6, 2 - lift)
    layer.hidden = false
  }
  return { draw, x, seat, unit: scale / dy }
}
