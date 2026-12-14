// The film and the live handoff share the same cartridge inputs and clock.
export const playAt = 25
export const frameSeconds = 70224 / 4194304
/** @type {[number, string][]} */
const jumps = [
  [32, 'right'],
  [86, 'left'],
  [140, 'right'],
  [194, 'right'],
]

export function demoInput(frame) {
  return jumps.find(([start]) => frame >= start && frame < start + 4)?.[1]
}

export function resumeDemo(game, seconds) {
  const end = Math.round(seconds / frameSeconds)
  for (let frame = 0; frame < end; frame++) {
    const direction = demoInput(frame)
    game.input(new Set(direction ? [direction] : []))
    game.advance(frameSeconds)
  }
  game.input(new Set())
}
