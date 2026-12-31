import { makeCourse } from '../course.js'
import { follow } from '../tools.js'

const shapes = {
  desktop: {
    ...{ unit: 2.5, x: 1110, top: 950, bottom: 5100, slot: 1900, flag: 4860 },
    crossings: [
      [930, 1480],
      [325, 2415],
      [930, 3035],
      [325, 3640],
      [930, 4450],
    ],
  },
  phone: {
    ...{ unit: 2, x: 270, top: 840, bottom: 4350, slot: 1790, flag: 4160 },
    crossings: [
      [124, 2110],
      [266, 2590],
      [124, 3110],
      [266, 3738],
    ],
  },
}
const grid = [
  [-75, 16],
  [-18, -16],
  [-37, 16],
  [-56, -16],
]
const build = ({ unit, x, top, bottom, slot, flag, crossings }) => {
  const course = makeCourse(
    x / unit,
    top / unit,
    crossings.map(([to, y]) => [to / unit, y / unit]),
    bottom / unit,
  )
  const start = course.stationAt(slot / unit),
    line = start - grid[0][0]
  const flagged = course.length - (bottom - flag) / unit
  const slots = grid.map(([from, lane]) => [line + from, lane])
  return { course, unit, start, line, finish: flagged, slots }
}
const drives = { desktop: build(shapes.desktop), phone: build(shapes.phone) }
export const of = (phone) => drives[phone ? 'phone' : 'desktop']
export const stops = (phone) => {
  const { course, unit, finish } = of(phone)
  return follow(course.at, 22, finish, unit, { gap: 14, coins: 9 })
}

export const lands = ['canyon', 'azure', 'park']
const other = (name) => (name === 'canyon' ? 'azure' : 'canyon')
/** The sheets this world is made of, with one of its looks. */
export const sheets = (look) => ({
  top: 'top ' + lands[look],
  outline: 'outline',
  sketch: 'sketch',
  first: 'world ' + lands[look],
  second: 'world ' + other(lands[look]),
})
