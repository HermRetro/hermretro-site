import { lerp } from '../math.js'

export function brushes(dot, rand, left, right) {
  function bands(top, bottom, colors) {
    const height = Math.ceil((bottom - top) / colors.length)
    colors.forEach((color, i) => {
      const y = Math.round(lerp(top, bottom, i / colors.length))
      dot(color, left, y, right - left, height + 1)
      if (!i) return
      for (let j = 0; j < 7; j++)
        for (let x = left + (j % 2); x < right; x += 2)
          if (j < 3 || rand() > 0.25 * j - 0.7) dot(colors[i - 1], x, y + j)
    })
  }
  function pine(x, y, h, color, light) {
    dot(color, x - 1, y - h, 2, h)
    for (let j = 0; j < 6; j++) {
      const start = y - h + h * j * 0.125
      for (let k = 0; k < h * 0.24; k++) {
        const r = Math.floor((0.24 + 0.104 * j) * k + rand() * 1.7)
        dot(color, x - r, start + k, r * 2 + 1)
        if (light && rand() > 0.53) dot(light, x + r - 1, start + k, 2)
      }
    }
  }
  function ridge(amp, period, color, { rim = '', trees = 0, foot = 2 } = {}) {
    let jitter = 0
    for (let x = left; x < right; x++) {
      jitter = 0.83 * jitter + (rand() - 0.5) * 2
      const wave = 0.5 + 0.29 * Math.sin(x / period) + 0.14 * Math.cos(x / 13) + 0.06 * Math.sin(x / 5)
      const y = Math.round(jitter - amp * wave)
      dot(color, x, y, 1, foot - y)
      if (rim && rand() > 0.37) dot(rim, x, y, 1, rand() * 3)
      if (trees && rand() > 0.76) pine(x, y + 3, trees * (0.5 + rand()), color)
    }
  }
  function mist(top, bottom, color) {
    for (let y = top; y < bottom; y++) {
      const thickness = Math.sin((Math.PI * (y - top + 0.5)) / (bottom - top))
      for (let x = left; x < right;) {
        const length = 5 + rand() * 28
        if (rand() < thickness * 0.62) dot(color, x, y, length)
        x += length + rand() * 9
      }
    }
  }
  function soil(top, bottom, color, blade) {
    for (let x = left; x < right; x++) {
      const y = Math.round(top - 2.4 * Math.sin(x / 23) - 1.4 * Math.sin(x / 9 + 1) - rand() * 1.4)
      dot(color, x, y, 1, bottom - y)
      if (rand() > 0.6) dot(rand() > 0.45 ? color : blade, x, y - 1 - rand() * 3, 1, 4)
    }
  }
  return { bands, pine, ridge, mist, soil }
}
