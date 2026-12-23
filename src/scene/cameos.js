import { pixels, sprite } from '../pixels.js'

const beeRows = [
  [
    '....K......K....',
    '.....K....K.....',
    '..WWW.KKKK.WWW..',
    '.WWWWKYYYYKWWWW.',
    '.WWWKYYYYYYKWWW.',
    '..WWKYKYYKYKWW..',
    '....KYKYYKYK....',
    '....KYYYYYYK....',
    '....KKKKKKKK....',
    '....KYYYYYYK....',
    '....KKKKKKKK....',
    '....KYYYYYYK....',
    '.....KKKKKK.....',
    '......KYYK......',
    '.......KK.......',
    '................',
  ],
  [
    '....K......K....',
    '.....K....K.....',
    '......KKKK......',
    '..WWWKYYYYKWWW..',
    '.WWWKYYYYYYKWWW.',
    '.WWWKYKYYKYKWWW.',
    '..WWKYKYYKYKWW..',
    '....KYYYYYYK....',
    '....KKKKKKKK....',
    '....KYYYYYYK....',
    '....KKKKKKKK....',
    '....KYYYYYYK....',
    '.....KKKKKK.....',
    '......KYYK......',
    '.......KK.......',
    '................',
  ],
]
const horseRows = [
  [
    '................',
    '.......KK...K...',
    '......KMMK.KCK..',
    '......KMMMKCCCK.',
    '.....KKMMKCCKCCK',
    '....KMMMMKCCKKCK',
    '...KMMMMKCCK..KK',
    '.KKKKKKCCCCK....',
    'K.KCCCCCCCCCK...',
    '..KCCCCCCCCCK...',
    '...KCCCCCCCK....',
    '...KCK...KCCK...',
    '..KCK.....KKCK..',
    '.KCK........KCK.',
    '.KK..........KK.',
    '................',
  ],
  [
    '................',
    '................',
    '.......KK...K...',
    '......KMMK.KCK..',
    '......KMMMKCCCK.',
    '.....KKMMKCCKCCK',
    '....KMMMMKCCKKCK',
    '...KMMMMKCCK..KK',
    '.KKKKKKCCCCK....',
    'K.KCCCCCCCCCK...',
    '..KCCCCCCCCCK...',
    '...KCCCCCCCK....',
    '...KCKKKKCK.....',
    '...KCK.KCK......',
    '....KCKKCK......',
    '....KK..KK......',
  ],
]
const carRows = [
  [
    'RRRR........................',
    'RDDR.......WWW..............',
    '.DD.......WWWBB.............',
    '.DDDRR...RRWWBB.............',
    '.RRRRRRRRRRRRRRRR...........',
    'TTTTRRRRWWWWRRRRRRRTTTT.....',
    'TTTTTRRRWKKWRRRRRRTTTTTTRR..',
    'TGGTTDDDWWWWDDDDDDTTGGTTRRRR',
    'TGGTTDDDDDDDDDDDDDTTGGTTDDDD',
    '.TTT...............TTTT.....',
  ],
]
const ink = '#10142c'
const draw = (frames, colors) => frames.map((rows) => sprite(rows, { K: ink, ...colors }))

const bee = draw(beeRows, { Y: '#ffce5c', W: '#d8ecff' })
const herd = [
  { C: '#c26f45', M: '#ffdf9e' },
  { C: '#e9d3b0', M: '#fff6de' },
  { C: '#7c7fb0', M: '#d4d2ee' },
].map((coat) => draw(horseRows, coat))
const [car] = draw(carRows, {
  R: '#f0454f',
  D: '#a92f4a',
  W: '#fff6de',
  B: '#7fd0ff',
  T: '#4d5277',
  G: '#c5c8de',
})

const dirt = '#e6b39a'

export function cameos(pen, time, still, visible, layout, { track, road, hive, shade }) {
  const { phone, W, unit, pad } = layout
  const edge = (pad + 24) * unit
  const rect = pixels(pen, unit)
  function stamp(image, x, y) {
    pen.globalAlpha = 1
    const { width, height } = image
    pen.drawImage(image, Math.round(x / unit - width / 2), Math.round(y / unit) - height)
  }
  function shadow(x, y, width) {
    pen.globalAlpha = 0.45
    rect('#070b1e', x - (width / 2) * unit, y - unit, width * unit, 2 * unit)
  }
  function trail(x, y, seed) {
    if (still) return
    for (let i = 0; i < 6; i++) {
      const age = (time * 1.7 + i / 6 + seed) % 1
      const size = Math.ceil(1 + 2 * age) * unit
      pen.globalAlpha = 0.5 * (1 - age)
      rect(
        shade(dirt),
        x - (age * 15 + (i % 3)) * unit,
        y - (1 + age * (3 + (i % 3) * 2)) * unit,
        size,
        size,
      )
    }
  }
  const passing = (period, speed, lag, rest) =>
    still ? W * rest : ((time + period - lag) % period) * speed - edge

  if (visible(track))
    herd.forEach((frames, i) => {
      const x = passing(22, phone ? 78 : 160, 2 + i * (phone ? 0.5 : 0.34), 0.2 + i * 0.09)
      const y = track + ((i % 2) * 2 - 1) * unit
      if (x > W + edge) return
      shadow(x, y, 13)
      trail(x - 6 * unit, y, i * 0.31)
      stamp(frames[Math.floor(time * 9 + i) % 2], x, y)
    })
  if (visible(road)) {
    const x = passing(23, phone ? 110 : 210, 4, 0.64)
    if (x < W + edge) {
      shadow(x, road, 27)
      trail(x - 13 * unit, road, 0)
      stamp(car, x, road)
      const nose = x + (car.width / 2) * unit
      for (let i = 0; i < 9; i++) {
        pen.globalAlpha = 0.3 * (1 - i / 9)
        rect('#ffe7a5', nose + i * 3 * unit, road - (4 + i * 0.3) * unit, 3 * unit, (3 + i * 0.5) * unit)
      }
    }
  }
  if (visible(hive)) {
    const x = W * (0.5 + 0.4 * Math.sin(time * 0.23 + 2.1) + 0.05 * Math.sin(time * 1.1))
    const y = hive + (phone ? 34 : 60) * Math.sin(time * 0.61) + 6 * Math.sin(time * 5)
    stamp(bee[Math.floor(time * 12) % 2], x, y)
  }
  pen.globalAlpha = 1
}
