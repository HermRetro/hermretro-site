import { execFileSync } from 'node:child_process'
import { boot } from './harness.mjs'
import { fileURLToPath } from 'node:url'

function capture(game, name) {
  const path = fileURLToPath(new URL('../assets/screens/' + name + '.png', import.meta.url))
  execFileSync('magick', ['-size', '160x144', '-depth', '8', 'rgba:-', '-strip', path], {
    input: game.step(2),
  })
}
for (const slug of ['apex-sprint-gp', 'starling-patrol', 'clover-cup']) {
  const game = await boot(slug)
  game.step(7, 'start')
  if (slug === 'apex-sprint-gp') {
    game.step(130, 'A')
  } else if (slug === 'starling-patrol') {
    game.step(185)
    game.step(76, 'A')
  } else {
    // Advance the track introduction and the stamina tip.
    game.step(75)
    game.step(9, 'A')
    game.step(48)
    game.step(9, 'A')
    game.step(210)
    game.step(22, 'left', 'A')
  }
  capture(game, slug)
  game.close()
}
