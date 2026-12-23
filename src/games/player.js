import './player.css'
import markup from './player.html?raw'
import { $, all } from '../shared.js'
import { demoScreen, frameSeconds, resumeDemo } from './demo.js'
import { loadGame, sound } from './emulator.js'

$('main').insertAdjacentHTML('beforeend', markup)
export const player = $('#player')
const screen = $('#player canvas').getContext('2d', { alpha: false })
const controls = all('#player [data-key]')
const dpad = $('#player .dpad')
const actions = {
  'apex-sprint-gp': ['Steer', 'Accelerate', 'Brake'],
  'starling-patrol': ['Fly', 'Fire', 'Fire'],
  'clover-cup': ['Steer', 'Gallop', null],
}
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
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyW: 'up',
  KeyS: 'down',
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
function press(source, ...keys) {
  held.set(source, keys)
  // Keep taps shorter than one video frame visible to the cartridge.
  for (const key of keys) taps.add(key)
}

// Slide a single thumb around the pad, including the four diagonals.
function steer(event) {
  const box = dpad.getBoundingClientRect()
  const x = (event.clientX - box.left) / box.width - 0.5
  const y = (event.clientY - box.top) / box.height - 0.5
  const keys = []
  if (Math.abs(x) > Math.max(0.09, Math.abs(y) * 0.45)) keys.push(x < 0 ? 'left' : 'right')
  if (Math.abs(y) > Math.max(0.09, Math.abs(x) * 0.45)) keys.push(y < 0 ? 'up' : 'down')
  press(event.pointerId, ...keys)
}

for (const button of controls) {
  button.onclick = (event) => {
    if (!event.detail) taps.add(button.dataset.key)
  }
}
for (const target of [dpad, ...all('.controls > button')]) {
  target.onpointerdown = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    screen.canvas.focus({ preventScroll: true })
    target.setPointerCapture(event.pointerId)
    if (target === dpad) steer(event)
    else press(event.pointerId, target.dataset.key)
  }
  target.onlostpointercapture = (event) => held.delete(event.pointerId)
}
dpad.onpointermove = (event) => {
  if (held.has(event.pointerId)) steer(event)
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
  const active = new Set(taps)
  for (const keys of held.values()) for (const key of keys) active.add(key)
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
    if (pad.axes[1] < -0.45 || pad.buttons[12]?.pressed) active.add('up')
    if (pad.axes[1] > 0.45 || pad.buttons[13]?.pressed) active.add('down')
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

export function startGame(stage, finish, opening) {
  const slug = stage.dataset.rom
  $('#download').href = '/roms/' + slug + '.gbc'
  player.classList.toggle('horizontal', slug === 'apex-sprint-gp')
  return playCartridge({
    title: stage.querySelector('strong').textContent,
    labels: actions[slug],
    load: (signal) => loadGame(slug, signal),
    finish,
    ...opening,
  })
}

export async function playCartridge(options) {
  stop()
  session = new AbortController()
  const { signal } = session
  const { title, finish, load, labels = ['Move', '', ''], demoTime = null, video, still } = options
  const [move, a, b] = labels
  $('#move-label').textContent = move
  $('#a-label').textContent = a ? ' · ' + a : ''
  $('#b-label').textContent = b ? ' · ' + b : ''
  $('#b-label').closest('div').hidden = b === null
  // Until the artwork loads, keep the plain, labelled controls available.
  if (!shell.isConnected || shell.getAttribute('src') !== finish) {
    shell.remove()
    shell.src = finish
  }
  $('#game-title').textContent = title
  player.dataset.state = 'loading'
  screen.canvas.setAttribute('aria-busy', 'true')
  screen.clearRect(0, 0, 160, 144)
  if (still?.naturalWidth) screen.drawImage(still, 0, 0)
  // Keep the paused game visible while the ROM and emulator load on the first visit.
  if (video && !video.seeking && video.readyState >= 2) {
    const { x, y, width, height } = demoScreen(video.videoWidth === 512)
    screen.drawImage(video, x, y, width, height, 0, 0, 160, 144)
    player.dataset.state = 'handoff'
  }
  if (!player.open) player.showModal()
  screen.canvas.focus({ preventScroll: true })
  $('#retry').onclick = () => playCartridge({ ...options, video: null })
  try {
    const next = await load(signal)
    if (signal.aborted) return next.close()
    game = next
    // Match the warm-up in the recording harness.
    const opening = game.advance(60 * frameSeconds)
    const pixels = demoTime !== null ? resumeDemo(game, demoTime) : null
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
