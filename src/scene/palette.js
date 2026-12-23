import { clamp, lerp } from '../math.js'

export const themes = [
  {
    sky: ['#101939', '#1c244a', '#292d57', '#433a62', '#684768', '#9c5d72', '#da806d', '#ffae72'],
    sun: '#ffdb91',
    glow: '#ffb678',
  },
  {
    sky: ['#101936', '#16204c', '#222c66', '#303d79', '#445988', '#607d99', '#88abbd', '#aed4c4'],
    sun: '#fff9dc',
    glow: '#b4cae2',
  },
  {
    sky: ['#291e4e', '#402663', '#673273', '#9b4679', '#ce567d', '#e27e88', '#f2a099', '#ffdaab'],
    sun: '#ffdb91',
    glow: '#ffb678',
  },
]

const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
const brightness = (color) => {
  const [r, g, b] = channels(color)
  return 0.3 * r + 0.59 * g + 0.11 * b
}
const ramp = (theme) => ['#000000', ...themes[theme].sky, '#ffffff']
const steps = ramp(0).map(brightness)

export function tint(theme) {
  if (!theme) return (color) => color
  const target = ramp(theme).map(channels)
  const known = new Map()
  function convert(color) {
    const light = brightness(color)
    const next = clamp(
      steps.findIndex((step) => step >= light),
      1,
      steps.length - 1,
    )
    const u = (light - steps[next - 1]) / (steps[next] - steps[next - 1])
    const mixed = target[next].map((channel, i) => Math.round(lerp(target[next - 1][i], channel, u)))
    return '#' + mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')
  }
  return (color) => {
    if (!known.has(color)) known.set(color, convert(color))
    return known.get(color)
  }
}
