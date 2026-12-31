import { curve, follow } from '../tools.js'

const flights = {
  desktop: [
    ...[
      [1130, 1010],
      [1190, 1160],
      [1050, 1330],
      [900, 1490],
      [1010, 1690],
      [1130, 1880],
    ],
    ...[
      [950, 2080],
      [820, 2290],
      [520, 2430],
      [300, 2580],
      [170, 2750],
      [340, 2940],
      [720, 3060],
    ],
    ...[
      [1060, 3220],
      [880, 3400],
      [740, 3560],
      [420, 3690],
      [200, 3850],
      [390, 4030],
      [160, 4210],
    ],
    ...[
      [400, 4410],
      [830, 4500],
      [1110, 4620],
      [1040, 4760],
      [1150, 4900],
      [1130, 5040],
    ],
  ],
  phone: [
    ...[
      [335, 880],
      [345, 1000],
      [300, 1130],
      [345, 1280],
      [200, 1415],
      [345, 1580],
      [250, 1790],
    ],
    ...[
      [80, 1930],
      [290, 2070],
      [120, 2210],
      [45, 2350],
      [90, 2490],
      [300, 2590],
      [120, 2700],
    ],
    ...[
      [50, 2850],
      [110, 3000],
      [305, 3110],
      [90, 3230],
      [45, 3420],
      [100, 3630],
      [300, 3740],
    ],
    ...[
      [120, 3850],
      [345, 3960],
      [320, 4080],
      [340, 4190],
      [300, 4300],
    ],
  ],
}
// Page height, distance to the side of the flight path and kind of every enemy.
const waves = {
  desktop: [
    ...[
      [1180, -20, 'grump'],
      [1400, 16, 'bee'],
      [1950, 6, 'grump'],
      [2030, -22, 'grump'],
    ],
    ...[
      [2110, 14, 'grump'],
      [3060, 4, 'bee'],
      [3160, 18, 'grump'],
      [3250, -20, 'grump'],
    ],
    ...[
      [3350, 16, 'bee'],
      [3450, -14, 'bee'],
      [3560, 8, 'grump'],
      [3660, -12, 'bee'],
    ],
    ...[
      [3760, 20, 'grump'],
      [3860, -6, 'grump'],
      [3950, 14, 'bee'],
      [4050, -18, 'grump'],
    ],
    ...[
      [4150, 10, 'bee'],
      [4250, 18, 'grump'],
      [4360, -8, 'bee'],
      [4460, 0, 'grump'],
    ],
  ],
  phone: [
    ...[
      [1130, -14, 'grump'],
      [1840, 6, 'grump'],
      [1935, 30, 'grump'],
      [2050, -18, 'grump'],
    ],
    ...[
      [2580, 0, 'bee'],
      [2640, 16, 'grump'],
      [2700, -10, 'bee'],
      [3010, 12, 'grump'],
    ],
    ...[
      [3070, -14, 'bee'],
      [3130, 6, 'grump'],
      [3210, 22, 'grump'],
      [3650, 10, 'bee'],
    ],
    ...[
      [3710, -20, 'grump'],
      [3770, 10, 'bee'],
      [3840, 12, 'grump'],
    ],
  ],
}
const bosses = { desktop: [850, 4950, 5015], phone: [140, 4190, 4275] }
const make = (name, unit, scale) => {
  const path = curve(flights[name].map(([x, y]) => [x / unit, y / unit]))
  const foes = waves[name].map(([y, aside, kind], i) => {
    const s = path.stationAt(y / unit),
      spot = path.at(s)
    return { kind, i, y, s, x: spot.x + aside * scale, at: spot.y, popped: null }
  })
  const [x, y, beaten] = bosses[name]
  const boss = { x: x / unit, y: y / unit, s: path.stationAt(beaten / unit), popped: null }
  return { path, unit, scale, foes, boss, idea: foes.filter((foe) => foe.y > 1500 && foe.y < 2200) }
}
const skies = { desktop: make('desktop', 2.5, 2), phone: make('phone', 2, 1) }
export const of = (phone) => skies[phone ? 'phone' : 'desktop']
export const stops = (phone) => {
  const { path, unit } = of(phone)
  return follow(path.at, 0, path.length, unit, { gap: 14 })
}

const names = ['day', 'dusk', 'storm']
/** The sheets this world is made of, with one of its looks. */
export const sheets = (look) => ({
  top: 'top ' + names[look],
  outline: 'outline',
  sketch: 'sketch',
  first: 'world ' + names[look],
  second: 'world storm',
})
