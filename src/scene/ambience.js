import { $ } from '../shared.js'
import { clamp } from '../math.js'

const toggle = $('#ambience')
const rate = 22050
let context,
  water,
  crickets,
  place = 0,
  heard = -1

function loop(seconds, sample, filter) {
  const buffer = context.createBuffer(1, seconds * rate, rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = sample(i / rate)
  const source = context.createBufferSource()
  const level = context.createGain()
  source.buffer = buffer
  source.loop = true
  level.gain.value = 0
  source.connect(filter).connect(level).connect(context.destination)
  source.start()
  return level.gain
}
const lapping = (t) => (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin((Math.PI * t) / 3) ** 2)
function chirping(t) {
  const calls = [
    [1.1, 4200],
    [1.7, 4650],
  ]
  return calls.reduce((sum, [gap, pitch], i) => {
    const call = (t + i * 0.5) % gap
    if (call > 0.18) return sum
    return sum + Math.sin(2 * Math.PI * pitch * t) * Math.max(0, Math.sin((2 * Math.PI * call) / 0.06))
  }, 0)
}

function start() {
  context = new AudioContext()
  water = loop(6, lapping, new BiquadFilterNode(context, { type: 'lowpass', frequency: 520 }))
  crickets = loop(18.7, chirping, new BiquadFilterNode(context, { type: 'highpass', frequency: 3000 }))
  mix(place)
}
export function mix(progress) {
  place = progress
  if (!context || Math.abs(place - heard) < 0.005) return
  heard = place
  const shore = clamp(Math.max(1 - place / 0.16, (place - 0.84) / 0.16), 0, 1)
  water.setTargetAtTime(0.02 + 0.14 * shore, context.currentTime, 0.4)
  crickets.setTargetAtTime(0.022 * (1 - 0.6 * shore), context.currentTime, 0.4)
}
function note(pitch, delay, length, volume) {
  const tone = context.createOscillator()
  const level = context.createGain()
  const at = context.currentTime + delay
  tone.type = 'triangle'
  tone.frequency.value = pitch
  level.gain.setValueAtTime(volume, at)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  tone.connect(level).connect(context.destination)
  tone.start(at)
  tone.stop(at + length)
}
const playing = () => context?.state === 'running'
export function coinSound() {
  if (!playing()) return
  note(880, 0, 0.09, 0.05)
  note(1318.5, 0.07, 0.3, 0.05)
}
export function beaconSound() {
  if (!playing()) return
  for (const [i, pitch] of [523.25, 659.25, 783.99, 1046.5].entries()) note(pitch, i * 0.13, 1.1, 0.05)
}

export function rest() {
  if (!context) return
  const wanted = toggle.getAttribute('aria-pressed') === 'true'
  if (wanted && !document.hidden && !$('dialog[open]')) void context.resume()
  else void context.suspend()
}
export function setupAmbience() {
  toggle.onclick = () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true'
    toggle.setAttribute('aria-pressed', String(on))
    if (!context) start()
    rest()
  }
}
