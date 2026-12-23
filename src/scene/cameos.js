import { pixels, sprite } from '../pixels.js'
import { clamp } from '../math.js'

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

export function cameos(pen, time, still, visible, { phone, W }, { hills, village }) {
  const size = phone ? 2 : 4
  function stamp(image, x, y) {
    pen.globalAlpha = clamp(Math.min(x, W - x) / 40, 0, 1)
    const w = image.width * size,
      h = image.height * size
    pen.drawImage(image, 2 * Math.round((x - w / 2) / 2), 2 * Math.round((y - h) / 2), w, h)
  }
  const rect = pixels(pen)
  const passing = (period, speed, lag, rest) =>
    still ? W * rest : ((time + period - lag) % period) * speed

  if (visible(hills))
    herd.forEach((frames, i) => {
      const x = passing(19, phone ? 88 : 210, 2 + i * (phone ? 0.42 : 0.36), 0.2 + i * 0.09)
      const stride = Math.floor(time * 9 + i) % 2
      stamp(frames[stride], x, hills + 2 + (i % 2) * 6)
    })
  if (visible(village)) {
    const x = passing(23, phone ? 120 : 300, 4, 0.64),
      y = village + 10
    stamp(car, x, y)
    const nose = x + (car.width / 2) * size
    for (let i = 0; i < 8; i++) {
      pen.globalAlpha = 0.24 * (1 - i / 8)
      rect('#ffe7a5', nose + i * 3 * size, y - (4 + i * 0.3) * size, 3 * size, (3 + i * 0.6) * size)
    }
  }
  const hive = hills + (village - hills) * 0.33
  if (visible(hive)) {
    const x = W * (0.5 + 0.4 * Math.sin(time * 0.23 + 2.1) + 0.05 * Math.sin(time * 1.1))
    const y = hive + (phone ? 34 : 60) * Math.sin(time * 0.61) + 6 * Math.sin(time * 5)
    stamp(bee[Math.floor(time * 12) % 2], x, y)
  }
  pen.globalAlpha = 1
}
