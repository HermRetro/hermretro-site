// The page's own circuit, in the game's pixels. Headings run clockwise from straight up.
export const radius = 75
export const half = 48
const down = Math.PI

function line(x, y, heading, length) {
  return { x, y, heading, length, bend: 0 }
}
function arc(x, y, heading, sweep, radius) {
  return { x, y, heading, length: radius * Math.abs(sweep), bend: Math.sign(sweep), radius }
}
function along(part, s) {
  const { x, y, heading, bend, radius } = part
  if (!bend) return { x: x + Math.sin(heading) * s, y: y - Math.cos(heading) * s, heading }
  const turned = heading + (bend * s) / radius
  return {
    x: x + bend * radius * (Math.cos(heading) - Math.cos(turned)),
    y: y + bend * radius * (Math.sin(heading) - Math.sin(turned)),
    heading: turned,
  }
}
// Straight down the page, crossing to each new x around the height given with it.
export function makeCourse(x, top, crossings, bottom, { bend: radius = 75, width: half = 48 } = {}) {
  const parts = []
  let from = 0,
    spot = { x, y: top, heading: down }
  const add = (part) => {
    if (part.length <= 0) return
    parts.push({ ...part, from })
    from += part.length
    spot = along(part, part.length)
  }
  for (const [next, middle] of crossings) {
    const gap = Math.abs(next - spot.x),
      side = Math.sign(spot.x - next)
    const sweep = gap < 2 * radius ? Math.acos(1 - gap / (2 * radius)) : Math.PI / 2
    const tall = 2 * radius * Math.sin(sweep)
    add(line(spot.x, spot.y, down, middle - tall / 2 - spot.y))
    add(arc(spot.x, spot.y, down, side * sweep, radius))
    add(line(spot.x, spot.y, spot.heading, gap - 2 * radius))
    add(arc(spot.x, spot.y, spot.heading, -side * sweep, radius))
  }
  add(line(spot.x, spot.y, down, bottom - spot.y))
  const at = (s, lane = 0) => {
    const part = parts.find((p) => s < p.from + p.length) ?? parts.at(-1)
    const { x, y, heading } = along(part, s - part.from)
    return {
      x: x + Math.cos(heading) * lane,
      y: y + Math.sin(heading) * lane,
      frame: Math.round((heading * 8) / Math.PI) & 15,
    }
  }
  const beads = Array.from({ length: Math.ceil(from / 8) }, (_, i) => at(i * 8))
  const clear = (x, y) => {
    let near = Infinity
    for (const bead of beads) near = Math.min(near, (bead.x - x) ** 2 + (bead.y - y) ** 2)
    return Math.sqrt(near) - half
  }
  const stationAt = (y) => {
    let s = 0
    while (s < from && at(s).y < y) s += 2
    return s
  }
  return { parts, length: from, top, bottom, at, clear, stationAt, radius, half }
}
