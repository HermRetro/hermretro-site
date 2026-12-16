import './player.css'
import { $, all } from '../shared.js'
import { demoScreen, frameSeconds, resumeDemo } from './demo.js'
import { loadGame, sound } from './emulator.js'

export const player = $('#player')
const screen = $('#player canvas').getContext('2d', { alpha: false })
const controls = all('#player [data-key]')
const keycaps = all('#player kbd')
const shell = new Image()
shell.alt = ''
shell.onload = () => $('#player .face').prepend(shell)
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
mute.onclick = (event) => {
  if (event.detail) screen.canvas.focus({ preventScroll: true })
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
    // Keep Space and Enter mapped to the game after a mouse press.
    event.preventDefault()
    screen.canvas.focus({ preventScroll: true })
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
  for (const cap of keycaps) cap.classList.toggle('pressed', active.has(binding[cap.dataset.code]))
  return active
}

function stop() {
  session?.abort()
  release()
  silence()
  game?.close()
  game = null
  for (const button of [...controls, ...keycaps]) button.classList.remove('pressed')
}
player.addEventListener('close', () => {
  if (!player.open) stop()
})
function failed() {
  stop()
  player.dataset.state = 'error'
  screen.canvas.removeAttribute('aria-busy')
  if (player.open) $('#retry').focus()
}

export async function startGame(stage, finish, demoTime = 0, video = null) {
  stop()
  session = new AbortController()
  const { signal } = session
  const slug = stage.dataset.rom
  // Until the artwork loads, keep the plain, labelled controls available.
  if (!shell.isConnected || shell.getAttribute('src') !== finish) {
    shell.remove()
    shell.src = finish
  }
  $('#game-title').textContent = stage.querySelector('strong').textContent
  $('#download').href = '/roms/' + slug + '.gbc'
  player.dataset.state = 'loading'
  screen.canvas.setAttribute('aria-busy', 'true')
  screen.clearRect(0, 0, 160, 144)
  // Keep the paused game visible while the ROM and emulator load on the first visit.
  if (video && !video.seeking && video.readyState >= 2) {
    const { x, y, width, height } = demoScreen(video.videoWidth === 512)
    screen.drawImage(video, x, y, width, height, 0, 0, 160, 144)
    player.dataset.state = 'handoff'
  }
  if (!player.open) player.showModal()
  screen.canvas.focus({ preventScroll: true })
  $('#retry').onclick = () => startGame(stage, finish, demoTime)
  try {
    const next = await loadGame(slug, signal)
    if (signal.aborted) return next.close()
    game = next
    // Frog Post streams its pond tiles with the LCD off for the first half second.
    const opening = game.advance(60 * frameSeconds)
    const pixels = demoTime ? resumeDemo(game, demoTime) : null
    screen.putImageData(new ImageData(pixels ?? opening, 160, 144), 0, 0)
    player.dataset.state = 'playing'
    screen.canvas.removeAttribute('aria-busy')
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
