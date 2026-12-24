// Boot the exact core shipped to the browser. No hardware or user profile is involved.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { cartridge, frameSeconds, linkCable } from '../src/games/emulator.js'

const file = (path) => readFileSync(new URL('../public/' + path, import.meta.url))
const init = runInNewContext(file('player/binjgb.js').toString() + ';Binjgb', {
  window: {},
  emulator: linkCable,
  document: { currentScript: { src: 'https://site.test/player/binjgb.js' } },
  TextDecoder,
})
export const core = () => init({ wasmBinary: file('player/binjgb.wasm'), print: () => {} })
export async function boot(slug, shared) {
  const module = shared ?? (await core())
  const game = cartridge(module, file('roms/' + slug + '.gbc'))
  let frame
  function step(count, ...keys) {
    game.input(new Set(keys))
    const image = game.advance(count * frameSeconds)
    if (image) frame = Buffer.from(image)
    return frame
  }
  step(60)
  return { step, close: game.close }
}
