import { $, motion } from '../shared.js'
import { lake } from './lake.js'
import { shore } from './shore.js'
import { camp } from './camp.js'
import { girl } from './girl.js'

const screen = $('canvas')
const ctx = screen.getContext('2d', { alpha: false })
let next, last, scene

function draw(ms) {
  const frame = motion.matches ? 0 : Math.floor(ms * 0.018)
  if (frame !== last) {
    for (const layer of scene) layer(ctx, frame / 18)
    last = frame
  }
  if (!motion.matches) next = requestAnimationFrame(draw)
}

function layout() {
  cancelAnimationFrame(next)
  const { clientWidth: width, clientHeight: height } = $('main')
  const portrait = width <= height
  const scale = portrait ? Math.min(width / 208, height / 320) : Math.min(width / 348, height / 288)
  const w = (screen.width = Math.round(width / scale))
  const h = (screen.height = Math.round(height / scale))
  let seed = 482
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const view = {
    w,
    h,
    portrait,
    rand,
    short: height < 420,
    water: Math.round(h * 0.69),
    floor: Math.round(h * 0.866),
    fire: Math.round(w / 2) + (portrait ? 5 : 13),
  }
  scene = [lake(view), shore(view), camp(view, girl($('#girl'), view))]
  last = -1
  draw(0)
  screen.hidden = false
  $('img').hidden = true
}

layout()
window.addEventListener('resize', layout)
motion.addEventListener('change', layout)
