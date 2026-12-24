import { pixels } from '../pixels.js'
import { coinsArt } from './coins.js'

export function drawLedge(pen, { x, y, pw }, unit, shade) {
  const rect = pixels(pen, unit)
  const left = x - pw / 2,
    across = Math.round(pw / unit)
  const ledge = (color, column, row, width, height) =>
    rect(shade(color), left + column * unit, y + row * unit, width * unit, height * unit)
  ledge('#10152c', 0, 0, across, 8)
  ledge('#56527a', 1, 1, across - 2, 5)
  ledge('#ffd194', 0, 0, across, 1)
  ledge('#ad7674', 1, 1, across - 2, 1)
  for (let i = 3; i < across - 4; i += 7) {
    ledge('#34304f', i, 3, 2, 2)
    ledge('#afa0b3', i, 3, 1, 1)
  }
  for (const i of [2, across - 5]) {
    ledge('#383857', i, 7, 3, 2)
    ledge('#282b49', i + 1, 9, 1, 2)
  }
}
export function drawCoin(pen, { x, y, phase }, time, { phone, unit }) {
  const image = coinsArt[[0, 0, 0, 1, 2, 3, 0, 0][Math.floor(time * 8 + phase * 0.86) % 8]],
    size = phone ? 1.5 : 2.5
  pen.drawImage(
    image,
    Math.round((x - 6 * size) / unit),
    Math.round((y - 8 * size + Math.sin(time * 3 + phase) * 2) / unit),
    (12 * size) / unit,
    (16 * size) / unit,
  )
}
