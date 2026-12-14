import { execFileSync } from 'node:child_process'
import { boot } from './harness.mjs'
import { fileURLToPath } from 'node:url'

function capture(game, name) {
  const path = fileURLToPath(new URL('../assets/screens/' + name + '.png', import.meta.url))
  execFileSync('magick', ['-size', '160x144', '-depth', '8', 'rgba:-', '-strip', path], {
    input: game.step(2),
  })
}
for (const slug of ['frog-post', 'dead-letter-lighthouse', 'signal-lost']) {
  const game = await boot(slug)
  capture(game, slug)
  if (slug === 'frog-post') {
    for (const name of ['night', 'morning']) {
      game.step(3, 'select')
      capture(game, name)
    }
  }
  game.close()
}
