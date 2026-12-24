import { motion } from '../shared.js'

// Only opacity ever moves here, which the browser can do without the page's help.
const easing = 'ease-in-out'
export const appear = (element, duration) =>
  motion.matches || element.animate({ opacity: [0, 1] }, { duration, easing })

const shown = new WeakMap()
/** Fade `next` in over what `host` shows, then take that away. */
export async function swap(host, next, duration) {
  if (shown.get(host) === next) return
  shown.set(host, next)
  const settled = () => shown.get(host) !== next
  const others = () => [...host.children].filter((child) => child !== next)
  const leave = async (gone, time) => {
    await Promise.all(gone.map((el) => el.animate({ opacity: 0 }, { duration: time, easing }).finished))
    if (!settled()) gone.forEach((el) => el.remove())
  }
  const below = next.parentNode === host,
    still = motion.matches || !duration || !host.children.length
  if (!below) host.append(next)
  if (still) return others().forEach((el) => el.remove())
  // Chosen again while it was still being covered: only uncover it.
  if (below) await leave(others().slice([...host.children].indexOf(next)), duration)
  else await appear(next, duration).finished
  if (!settled()) await leave(others(), duration / 2)
}
/** Leave copies of these canvases behind, which fade out where they are. */
export function linger(canvases, duration) {
  if (motion.matches) return
  for (const canvas of canvases) {
    const copy = /** @type {HTMLCanvasElement} */ (canvas.cloneNode())
    const { top, left, width, height, zIndex } = getComputedStyle(canvas)
    copy.removeAttribute('id')
    copy.className = 'rider'
    Object.assign(copy.style, { top, left, width, height, zIndex })
    copy.getContext('2d').drawImage(canvas, 0, 0)
    canvas.before(copy)
    copy.animate({ opacity: [1, 0] }, { duration, easing }).onfinish = () => copy.remove()
  }
}
