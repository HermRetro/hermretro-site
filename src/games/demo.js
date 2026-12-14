// The film and the live handoff share the same cartridge inputs and clock.
export const playAt = 40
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
  let pixels
  for (let frame = 0; frame < end; frame++) {
    const direction = demoInput(frame)
    game.input(new Set(direction ? [direction] : []))
    pixels = game.advance(frameSeconds) ?? pixels
  }
  game.input(new Set())
  return pixels
}

// Pixel bounds of the cartridge display in each edit, also used while the player loads.
export function demoScreen(phone) {
  return phone ? { x: 16, y: 152, width: 480, height: 432 } : { x: 396, y: 55, width: 640, height: 576 }
}
