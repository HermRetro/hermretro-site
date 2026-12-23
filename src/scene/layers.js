import { $ } from '../shared.js'
import { clamp } from '../math.js'
import { canvas } from '../pixels.js'

export const far = { speed: 0.07, reach: 12 },
  middle = { speed: 0.035, reach: 6 },
  near = { speed: 0, reach: 0 }
export const depth = 28
const highest = 132
let scenes = []

export function plan(list) {
  scenes = list
}
function open(scene) {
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
function compose({ row, layers }) {
  const ctx = $('#sky').getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  for (const { image, top, shift } of layers) ctx.drawImage(image, 0, row + top + shift)
}
export function prepare() {
  const next = scenes.find((scene) => !scene.layers)
  if (!next) return
  open(next)
  compose(next)
}
export function drift(viewTop, still, { H, sceneHeight, unit }) {
  const half = sceneHeight / 2,
    center = viewTop + half
  for (const scene of scenes) {
    if (Math.abs(center - scene.foot) > sceneHeight + highest * unit) continue
    const passed = still ? 0 : center - Math.min(scene.foot, H - half)
    let changed = !scene.layers
    if (changed) open(scene)
    for (const layer of scene.layers) {
      const shift = clamp(Math.round((passed * layer.speed) / unit), -layer.reach, layer.reach)
      if (shift === layer.shift) continue
      layer.shift = shift
      changed = true
    }
    if (changed) compose(scene)
  }
}
