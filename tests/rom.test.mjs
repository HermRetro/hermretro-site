import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { boot } from '../games/harness.mjs'
import { demoInput, gridFrames, frameSeconds } from '../src/games/demo.js'

// Library builds, including Starling Patrol 20 among the similarly named projects.
const builds = {
  'apex-sprint-gp': 'f652a226e2f81a58265f883e3bafe521e0a7a1762d97fb77d41175666ff9f642',
  'starling-patrol': '4a942c304ba01b574fb1ca2dbcb584d5b687d23a3f3e5756bd6e0937b99384b4',
  'clover-cup': 'e49d723029a04ae71568b66e8bb621d09fc93b584aaf6172465eaeab77e26666',
}
for (const [slug, expected] of Object.entries(builds)) {
  test(slug + ' boots the selected library ROM and responds to controls', async (t) => {
    const rom = readFileSync(new URL('../public/roms/' + slug + '.gbc', import.meta.url))
    assert.equal(createHash('sha256').update(rom).digest('hex'), expected)
    async function run(keys) {
      const game = await boot(slug)
      t.after(game.close)
      const title = game.step(1)
      game.step(7, 'start')
      assert.ok(!game.step(75).equals(title))
      if (slug === 'clover-cup') {
        game.step(9, 'A')
        game.step(48)
        game.step(9, 'A')
        game.step(210)
      }
      return game.step(70, ...keys)
    }
    const idle = await run([])
    const moving = await run(['A', 'left', 'up'])
    assert.ok(!idle.equals(moving))
    if (slug !== 'apex-sprint-gp') assert.ok(!moving.equals(await run(['A', 'left', 'down'])))
  })
}
test('Apex race continues from the starting grid through the first bend', async (t) => {
  const game = await boot('apex-sprint-gp')
  t.after(game.close)
  const snapshots = new Set()
  for (let i = 0; i < gridFrames + Math.round(5 / frameSeconds); i++) {
    const pixels = game.step(1, ...demoInput(i))
    if (i >= gridFrames && i % 30 === 0) snapshots.add(pixels.toString('base64'))
  }
  // The starting lights stay red for the first two samples.
  assert.equal(snapshots.size, 9)
})
