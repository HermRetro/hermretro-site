import { makeCourse } from '../course.js'
import { follow } from '../tools.js'

const shapes = {
  desktop: {
    ...{ unit: 2.5, scale: 2, x: 1090, top: 950, bottom: 5100, line: 2060, hay: 4620, flag: 4850 },
    turn: { bend: 34, width: 26 },
    crossings: [
      [960, 1500],
      [300, 2415],
      [960, 3035],
      [300, 3640],
      [950, 4450],
    ],
  },
  phone: {
    ...{ unit: 2, scale: 1, x: 270, top: 840, bottom: 4350, line: 1900, hay: 3850, flag: 4160 },
    turn: { bend: 44, width: 30 },
    crossings: [
      [124, 2110],
      [266, 2590],
      [124, 3110],
      [266, 3738],
    ],
  },
}
// Where she mounts, below the grandstand.
export const gate = 44
// Behind the line, the four stand two by two.
const grid = [
  [-34, 13],
  [-12, -13],
  [-12, 13],
  [-34, -13],
]
// Everything here is measured in the game's pixels, which are larger than the page's on a desktop.
const build = ({ unit, scale, x, top, bottom, line: at, hay, flag, crossings, turn }) => {
  const by = unit * scale
  const course = makeCourse(
    x / by,
    top / by,
    crossings.map(([to, y]) => [to / by, y / by]),
    bottom / by,
    turn,
  )
  const start = course.stationAt(at / by) + grid[0][0]
  const finish = course.length - (bottom - flag) / by
  // The first version has no hay bales yet.
  const bales = []
  for (let s = start + 170, i = 0; s < finish - 60; s += 120, i++) {
    const y = course.at(s).y * by
    if (y > hay) bales.push([s, i % 2 ? 15 : -15])
  }
  return { course, unit, scale, by, start, line: start - grid[0][0], finish, bales }
}
const tracks = {
  desktop: build(shapes.desktop),
  phone: build(shapes.phone),
}
export const of = (phone) => tracks[phone ? 'phone' : 'desktop']
export const stops = (phone) => {
  const { course, by, finish } = of(phone)
  return follow(course.at, gate, finish, by, { gap: phone ? 14 : 7 })
}

/** The sheets this world is made of, with one of its looks. */
export const sheets = (look) => ({
  top: 'top ' + look,
  outline: 'outline',
  sketch: 'sketch',
  first: 'first ' + look,
  second: 'second ' + look,
})
