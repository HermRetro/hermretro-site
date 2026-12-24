import { $, motion } from '../shared.js'
import { player } from './player.js'

const flight = { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

function between(from, to, box, scale = 1) {
  const size = from.width / to.width
  const x = from.x - box.x - (to.x - box.x) * size,
    y = from.y - box.y - (to.y - box.y) * size
  return [
    { transformOrigin: '0 0', transform: `translate(${x / scale}px, ${y / scale}px) scale(${size})` },
    { transformOrigin: '0 0', transform: 'none' },
  ]
}

export function liftOff(device) {
  if (motion.matches) return
  const handheld = $('.handheld'),
    face = $('#player .face').getBoundingClientRect(),
    width = innerWidth
  handheld.animate(
    between(device.getBoundingClientRect(), face, handheld.getBoundingClientRect()),
    flight,
  )
  device.style.opacity = '0'
  player.addEventListener(
    'close',
    () => {
      device.style.opacity = ''
      if (motion.matches || width !== innerWidth) return
      const home = device.getBoundingClientRect()
      const frames = between(face, home, home, home.width / device.offsetWidth)
      device.classList.add('landing')
      device.animate(
        frames.map((frame) => ({ ...frame, zIndex: 7 })),
        flight,
      ).onfinish = () => device.classList.remove('landing')
    },
    { once: true },
  )
}
