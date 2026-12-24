export const far = { speed: 0.07, reach: 12 },
  middle = { speed: 0.035, reach: 6 },
  near = { speed: 0, reach: 0 }
export const depth = 28
export function coastline(m, gy = m ? 28 : 33) {
  const { tx, ty, shore, mx, my, r } = m
    ? { tx: 151, ty: -59, shore: 122, mx: 146, my: -32, r: 30 }
    : { tx: 415, ty: -74, shore: 292, mx: 392, my: -40, r: 46 }
  const bank = (y) => shore + (m ? 12 : 24) * (1 - Math.exp((gy - y) / 9)) + (y - gy) * (m ? 0.3 : 0.7)
  const island = (x) => 38 * Math.exp(-(((x - tx) / 39) ** 2))
  return { tx, ty, gy, shore, mx, my, r, bank, island }
}

export function painters(kit, { tx, ty, gy, shore, mx, r, bank, island }) {
  const { m, w, pad, left, right, span, unit, floor, at } = kit
  const { dot, raw, rand, lamps, waves } = kit
  const { pine, ridge, mist, soil } = kit.brush

  function lamp(x, y, w, h) {
    lamps.push({ x: Math.round(x) * unit, y: at(y), w: w * unit, h: h * unit, k: rand() * 6 })
  }
  function cottage(x, y, d, lit) {
    const high = Math.round(d * 0.76),
      roof = y - high
    dot('#121632', x - d, roof, 2 * d, high + 4)
    dot('#29233e', x - d + 1, roof + 1, d - 1, high)
    dot('#11152d', x + d * 0.47, roof - d * 0.6, 4, d * 0.75)
    for (let j = 0; j < d * 0.76; j++) {
      const r = Math.floor(j * 1.54)
      dot('#171732', x - r, roof - d * 0.76 + j, 2 * r + 1, 2)
      dot(j % 5 === 0 ? '#a45e69' : '#70465e', x - r, roof - d * 0.76 + j, r + 1, 2)
      dot('#e79170', x - r, roof - d * 0.76 + j, 2)
    }
    for (let k = -1; k <= 1; k++) {
      if (!lit && rand() < 0.55) continue
      const X = x + k * d * 0.61,
        Y = roof + high * 0.25
      raw('#9c5c56', X - 1, Y - 1, 6, 7)
      raw('#ffd88a', X, Y, 4, 5)
      raw('#623e50', X + 2, Y, 1, 5)
      raw('#623e50', X, Y + 2, 4)
      lamp(X, Y, 4, 5)
    }
  }

  function forest(layer, trees) {
    layer(far, -100)
    ridge(52, 39, '#39355d', { rim: '#644870', trees: 8, foot: far.reach })
    layer(middle, -80)
    ridge(31, 57, '#222546', { trees: 18, foot: middle.reach })
    layer(near, -230, depth)
    mist(-34, -3, '#3b3a62')
    for (let i = 0; i < trees; i++) {
      const x = rand() * w - pad
      const h = (0.37 + Math.abs(x / span - 0.5)) * Math.min(149, 70 + rand() * 100)
      pine(x, 0, h, '#101832', '#222647')
    }
    soil(-3, depth, '#101832', '#343761')
  }
  function racecourse(layer) {
    layer(far, -120)
    ridge(98, 42, '#584568', { rim: '#bd7979', foot: far.reach })
    layer(middle, -100)
    ridge(79, 28, '#3e375b', { rim: '#795672', foot: middle.reach })
    ridge(50, 40, '#282949', { rim: '#4c4262', trees: 8, foot: middle.reach })
    layer(near, -90, depth)
    mist(-32, -8, '#4a4168')
    ridge(22, 33, '#141b38', { trees: 13 })
    for (let x = left; x < right; x += 12 + rand() * 24) pine(x, -4, 14 + rand() * 42, '#121832')
    dot('#121832', left, -9, w, depth)
    dot('#6b5470', left, -13, w)
    for (let x = left; x < right; x += 15) dot('#6b5470', x, -13, 1, 6)
    dot('#8d6370', left, -7, w)
    dot('#5a4562', left, -6, w, 5)
    for (let i = 0; i < w / 3; i++) dot('#7c5a6b', rand() * w - pad, -5 + rand() * 3, 2 + rand() * 5)
    soil(0, depth, '#121832', '#4c4262')
  }
  function town(layer) {
    layer(far, -90)
    ridge(69, 37, '#44325a', { rim: '#86566e', foot: far.reach })
    layer(middle, -80)
    ridge(47, 46, '#30294c', { trees: 8, foot: middle.reach })
    layer(near, -90, 48)
    mist(-46, -14, '#4d3a5f')
    for (let x = left; x < right; x += 16 + rand() * 18)
      cottage(x, -19 - rand() * 11, 9 + rand() * 9, false)
    for (let x = left; x < right; x += 30 + rand() * 20) cottage(x, -7, 17 + rand() * 13, true)
    ridge(11, 26, '#0e142d', { trees: 5 })
    dot('#6a5674', left, -4, w)
    dot('#38345a', left, -3, w, 5)
    for (let i = 0; i < w / 4; i++) dot('#4b456d', rand() * w - pad, -2 + rand() * 3, 1 + rand() * 4)
    dot('#0e142d', left, 2, w, 11)
    for (let x = left; x < right; x += 9) {
      dot('#20264a', x, 3, 8, 3)
      dot('#1a2041', x - 4, 7, 8, rand() * 3 + 1)
    }
    const rope = (x) => 10 + Math.abs(Math.sin((x + pad) / 62)) * (m ? 11 : 16)
    for (let x = left; x < right; x++) dot('#2b2a4e', x, rope(x), 1, 2)
    for (let x = left + 18; x < right; x += 36) {
      const y = rope(x)
      dot('#2b2a4e', x, y, 1, 7)
      dot('#ac6f55', x - 3, y + 5, 7, 8)
      raw('#ffda89', x - 2, y + 6, 5, 6)
      dot('#482f47', x - 3, y + 4, 7, 2)
      dot('#482f47', x - 3, y + 12, 7, 2)
      lamp(x - 2, y + 6, 5, 6)
    }
  }
  function shoreline(layer) {
    layer(far, -50)
    ridge(36, 29, '#423457', { rim: '#956287', foot: far.reach })

    layer(near, -110, floor)
    ridge(19, 18, '#1f2747', { trees: 6 })
    dot('#2b3158', left, 0, w, floor)
    for (let i = 0; i < w * 1.3; i++)
      dot(i % 3 ? '#454a72' : '#9a6a7c', rand() * w - pad, rand() * 90, rand() * 14 + 1)
    for (let i = 0; i < 80; i++) {
      const x = mx + (rand() - 0.5) * r * 1.7,
        y = 18 + rand() * (floor - 18)
      if (y < gy || x > bank(y) + 4) waves.push([x * unit, at(y), rand() * 7])
    }
    for (let x = left; x < right; x++) {
      const height = island(x) + rand() * 3
      if (height > 4) dot('#111730', x, 17 - height, 1, height)
      if (height > 4 && rand() > 0.5) dot('#5a5484', x, 17, 1 + rand() * 5)
    }
    for (let i = 0; i < -14 - ty; i++) {
      const v = 6 + Math.floor(i / 12)
      dot('#121833', tx - v, ty + i, 2 * v + 1)
      raw(i % 24 < 11 ? '#f5b47f' : '#d35456', tx - v + 1, ty + i, v + 2)
      raw(i % 24 < 11 ? '#8b6172' : '#7f4158', tx + 3, ty + i, v - 3)
      if (i % 16 < 5) raw('#202039', tx - 2, ty + i, 3)
    }
    raw('#111836', tx - 12, ty - 2, 25, 4)
    raw('#311e35', tx - 8, ty - 14, 17, 12)
    raw('#3d3a5e', tx - 6, ty - 12, 13, 9)
    raw('#5b5680', tx, ty - 12, 2, 9)
    for (let j = 0; j < 10; j++) {
      raw('#172343', tx - j - 1, ty - 23 + j, 3 + 2 * j)
      raw('#fb9563', tx - j, ty - 23 + j, j)
    }
    raw('#192037', tx, ty - 29, 1, 9)
    raw('#ffda92', tx - 1, ty - 30, 3, 3)
    for (let y = gy; y < floor; y++) {
      const edge = Math.round(bank(y) + (rand() - 0.5) * 3)
      dot('#101630', left, y, edge - left)
      dot('#646088', edge - 2 - rand() * 3, y, 3)
      if (rand() > 0.45) dot('#8f87ab', edge + 1 + rand() * 2, y, 2 + rand() * 6)
    }
    for (let i = 0; i < w / 9; i++) {
      const y = gy + 10 + rand() * (floor - gy - 12),
        x = left + rand() * (bank(y) - left - 14)
      dot('#1c2347', x, y, 3 + rand() * 6, 2)
      dot('#272d54', x + 1, y, 2 + rand() * 3)
    }
    for (let x = left; x < shore; x++) {
      dot('#646088', x, gy, 1, 6 + rand() * 2)
      dot('#ffb376', x, gy, 1, 1 + rand())
      if (rand() > 0.7) dot('#dc8a73', x, gy - rand() * 4, 1, 4)
    }
  }

  return { forest, racecourse, town, shoreline, cottage }
}
