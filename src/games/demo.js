// The edit and live takeover share one input timeline, starting at lights out.
export const playAt = 40
export const frameSeconds = 70224 / 4194304
export const gridFrames = 75

export function demoInput(frame) {
  if (frame < 7) return ['start']
  if (frame >= 255 && frame < 319) return ['A', 'right']
  return ['A']
}

export function resumeDemo(game, seconds) {
  const end = gridFrames + Math.round(seconds / frameSeconds)
  let pixels
  for (let frame = 0; frame < end; frame++) {
    game.input(new Set(demoInput(frame)))
    pixels = game.advance(frameSeconds) ?? pixels
  }
  game.input(new Set())
  return pixels
}

export function demoScreen(phone) {
  return phone ? { x: 16, y: 152, width: 480, height: 432 } : { x: 396, y: 55, width: 640, height: 576 }
}
