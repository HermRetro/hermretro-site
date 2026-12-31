import { $, all, motion } from '../shared.js'
import { canvas } from '../pixels.js'
import * as tiles from './tiles.js'
import { swap } from './fades.js'

// Every world is a few sheets, painted by a worker before they are needed.
const host = $('.backdrop')
const slots = all('.backdrop > div')
let wanted, current
/** @type {Map<string, any>} */
const sheets = new Map()
let shape,
  queue = [],
  busy = null

let worker = null
if ('OffscreenCanvas' in window) {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => (data ? done(data) : paintHere())
  worker.onerror = paintHere
}
/** Paint on the page itself, in a browser whose workers cannot. */
async function paintHere() {
  worker?.terminate()
  worker = null
  if (!busy) return
  try {
    const { paint } = await import('./painter.js')
    done(await paint(busy.shape, busy.world, busy.sheet))
  } catch {
    sheets.delete(busy.key)
    busy.done()
    next()
  }
}
function next() {
  busy = queue.shift()
  if (!busy) return
  if (worker) worker.postMessage({ shape: busy.shape, world: busy.world, sheet: busy.sheet })
  else void paintHere()
}
function done({ image, x, y, scale, notes }) {
  const { unit, top } = busy.shape
  const sheet = image instanceof HTMLCanvasElement ? image : unpack(image)
  Object.assign(sheet.style, {
    ...{ left: x * unit + 'px', top: top + y * unit + 'px' },
    ...{ width: sheet.width * scale * unit + 'px', height: sheet.height * scale * unit + 'px' },
  })
  busy.done(Object.assign(busy, { canvas: sheet, notes, x, y, scale }))
  next()
}
// Not a bitmap canvas: Firefox crashes when the sky's own fade meets one.
function unpack(bitmap) {
  const sheet = canvas(bitmap.width, bitmap.height)
  sheet.getContext('2d').drawImage(bitmap, 0, 0)
  bitmap.close()
  return sheet
}
/** A sheet, painted before all others if it is `urgent`. */
export function ask(world, sheet, urgent = false) {
  const key = world + ' ' + sheet
  let job = sheets.get(key)
  if (!job) {
    job = { key, shape, world, sheet }
    job.ready = new Promise((resolve) => (job.done = resolve))
    sheets.set(key, job)
    queue.push(job)
  }
  if (urgent && queue.includes(job)) queue = [job, ...queue.filter((other) => other !== job)]
  if (!busy) next()
  return job
}
/** Change both halves together, even if the worker finishes them in different frames. */
export async function show(jobs, duration, burst) {
  wanted = jobs
  if (jobs.some((job) => !job.canvas)) await Promise.all(jobs.map((job) => job.ready))
  if (wanted !== jobs || jobs.some((job) => !job.canvas)) return
  if (current && jobs.every((job, i) => current[i] === job)) return
  if (burst && current && !motion.matches) tiles.start(host, current, duration, burst)
  else tiles.finish()
  slots.forEach((slot, i) => swap(slot, jobs[i].canvas, burst ? 0 : duration))
  current = jobs
}
export const notesOf = (world, sheet) => sheets.get(world + ' ' + sheet)?.notes
/** Forget every sheet but these, without leaving anyone waiting for one. */
export function keep(jobs) {
  for (const [key, job] of sheets) {
    if (jobs.includes(job)) continue
    sheets.delete(key)
    job.done()
  }
  queue = queue.filter((job) => jobs.includes(job))
}
export function fit(next) {
  tiles.finish()
  wanted = current = null
  if (shape?.phone !== next.phone) for (const slot of slots) slot.replaceChildren()
  shape = next
  keep([])
}
