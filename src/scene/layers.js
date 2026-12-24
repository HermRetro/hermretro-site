import { $ } from '../shared.js'
import { clamp } from '../math.js'
import { canvas } from '../pixels.js'
import { near, depth } from './scenes.js'

const highest = 132
let scene

/** The one scene whose hills trail the page: where it stands and how to paint its layers. */
export function plan(next) {
  scene = next
}
function open() {
  const { width } = $('#sky')
  const image = canvas(width, highest + depth)
  image.getContext('2d').drawImage($('#sky'), 0, highest - scene.row)
  scene.layers = [{ image, top: -highest, ...near, shift: 0 }]
  scene.paint((kind, top, bottom = kind.reach) => {
    const layer = { image: canvas(width, bottom - top), top, ...kind, shift: 0 }
    scene.layers.push(layer)
    return layer.image
  })
}
function compose() {
  const ctx = $('#sky').getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  for (const { image, top, shift } of scene.layers) ctx.drawImage(image, 0, scene.row + top + shift)
}
export function prepare() {
  if (scene.layers) return
  open()
  compose()
}
export function drift(viewTop, still, { H, sceneHeight, unit }) {
  const half = sceneHeight / 2,
    center = viewTop + half
  if (Math.abs(center - scene.foot) > sceneHeight + highest * unit) return
  const passed = still ? 0 : center - Math.min(scene.foot, H - half)
  let changed = !scene.layers
  if (changed) open()
  for (const layer of scene.layers) {
    const shift = clamp(Math.round((passed * layer.speed) / unit), -layer.reach, layer.reach)
    if (shift === layer.shift) continue
    layer.shift = shift
    changed = true
  }
  if (changed) compose()
}
