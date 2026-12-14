import { $, all } from '../shared.js'
import { frameSeconds, resumeDemo } from './demo.js'
import { loadGame, sound } from './emulator.js'

export const player = $('#player')
const screen = $('#player canvas').getContext('2d', { alpha: false })
const controls = all('#player [data-key]')
const mute = $('#sound')
const held = new Map()
const taps = new Set()
const binding = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'A',
  KeyZ: 'A',
  KeyX: 'B',
  Enter: 'start',
  ShiftRight: 'select',
}
let session, game, audio
function release() {
  held.clear()
  taps.clear()
  game?.input(taps)
}
function silence() {
  audio?.close()
  audio = null
  mute.setAttribute('aria-pressed', 'false')
}
mute.onclick = () => {
  if (audio) return silence()
  audio = sound()
  mute.setAttribute('aria-pressed', 'true')
}
function press(source, key) {
  held.set(source, key)
  // Keep taps shorter than one video frame visible to the cartridge.
  taps.add(key)
}
for (const button of controls) {
  button.onpointerdown = (event) => {
    if (event.button !== 0) return
    button.setPointerCapture(event.pointerId)
    press(event.pointerId, button.dataset.key)
  }
  button.onlostpointercapture = (event) => held.delete(event.pointerId)
  button.onclick = (event) => {
    if (!event.detail) taps.add(button.dataset.key)
  }
}
document.addEventListener('keydown', (event) => {
  if (!player.open || event.altKey || event.metaKey || event.ctrlKey) return
  const key = binding[event.code]
  if (!key) return
  if (
    (event.key === 'Enter' || event.key === ' ') &&
    event.target instanceof Element &&
    event.target.closest('button,a')
  )
    return
  event.preventDefault()
  if (!event.repeat) press(event.code, key)
})
document.addEventListener('keyup', (event) => held.delete(event.code))
window.addEventListener('blur', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    release()
    silence()
  }
})

function buttons() {
  const active = new Set([...held.values(), ...taps])
  let pads = []
  try {
    pads = navigator.getGamepads?.() ?? []
  } catch {
    // Embedded previews can deny controller access. Keyboard and touch still work.
  }
  for (const pad of pads) {
    if (!pad || pad.mapping !== 'standard') continue
    if (pad.axes[0] < -0.45 || pad.buttons[14]?.pressed) active.add('left')
    if (pad.axes[0] > 0.45 || pad.buttons[15]?.pressed) active.add('right')
    if (pad.buttons[0]?.pressed) active.add('A')
    if (pad.buttons[1]?.pressed) active.add('B')
    if (pad.buttons[9]?.pressed) active.add('start')
    if (pad.buttons[8]?.pressed) active.add('select')
  }
  for (const button of controls) button.classList.toggle('pressed', active.has(button.dataset.key))
  return active
}

function stop() {
  session?.abort()
  release()
  silence()
  game?.close()
  game = null
  for (const button of controls) button.classList.remove('pressed')
}
player.addEventListener('close', () => {
  if (!player.open) stop()
})
function failed() {
  stop()
  player.dataset.state = 'error'
}

export async function startGame(stage, demoTime = 0) {
  stop()
  session = new AbortController()
  const { signal } = session
  const slug = stage.dataset.rom
  $('#game-title').textContent = stage.querySelector('strong').textContent
  $('#download').href = '/roms/' + slug + '.gbc'
  player.dataset.state = 'loading'
  screen.clearRect(0, 0, 160, 144)
  if (!player.open) player.showModal()
  screen.canvas.focus({ preventScroll: true })
  $('#retry').onclick = () => startGame(stage, demoTime)
  try {
    const next = await loadGame(slug, signal)
    if (signal.aborted) return next.close()
    game = next
    // Frog Post streams its pond tiles with the LCD off for the first half second.
    game.advance(60 * frameSeconds)
    if (demoTime) resumeDemo(game, demoTime)
    player.dataset.state = 'playing'
    gameFrame(0.04)
  } catch (error) {
    if (!signal.aborted) failed()
  }
}
export function gameFrame(dt) {
  if (!game || !dt) return
  try {
    game.input(buttons())
    const frame = game.advance(dt, audio?.push)
    if (frame) {
      taps.clear()
      screen.putImageData(new ImageData(frame, 160, 144), 0, 0)
    }
  } catch {
    failed()
  }
}
