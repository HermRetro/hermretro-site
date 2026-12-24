import { $ } from '../shared.js'

// Whatever rides through a world has a canvas of its own, so it glides
// instead of keeping to the page's large pixels.
const across = 44
const riders = []
let placed = 0

/** Draw one rider with `paint`, or only move it when it still looks the same. */
export function place({ W, unit, zoom, rise, dpr, stageWidth }, x, y, name, paint) {
  const key = name + ' ' + unit
  const rider = (riders[placed] ??= $('article').appendChild(document.createElement('canvas')))
  placed++
  // Land on whole screen pixels to stay crisp.
  const left = (stageWidth - W * zoom) / 2
  const snap = (n, from) =>
    (Math.round((from + (n - across / 2) * unit * zoom) * dpr) / dpr - from) / zoom
  rider.hidden = false
  rider.style.transform = `translate(${snap(x, left)}px, ${snap(y, rise * zoom)}px)`
  if (rider.dataset.key === key) return
  rider.dataset.key = key
  rider.className = 'rider'
  rider.width = rider.height = across
  rider.style.width = across * unit + 'px'
  const ctx = rider.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.translate(across / 2, across / 2)
  paint(ctx)
}
/** Hide the riders that were not placed since the last time. */
export function settle() {
  riders.slice(placed).forEach((rider) => (rider.hidden = true))
  placed = 0
}
export const seen = () => riders.filter((rider) => !rider.hidden)
