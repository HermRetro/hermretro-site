// Boot the exact core shipped to the browser. No hardware or user profile is involved.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { cartridge } from '../src/games/emulator.js'

const file = (path) => readFileSync(new URL('../public/' + path, import.meta.url))
const init = runInNewContext(file('player/binjgb.js').toString() + ';Binjgb', {
  window: {},
  document: { currentScript: { src: 'https://site.test/player/binjgb.js' } },
  TextDecoder,
})
export async function boot(slug) {
  const module = await init({ wasmBinary: file('player/binjgb.wasm'), print: () => {} })
  const create = module._emulator_new_simple
  let core
  module._emulator_new_simple = (...args) => (core = create(...args))
  const game = cartridge(module, file('roms/' + slug + '.gbc'))
  const read = (address) => module._emulator_read_mem(core, address)
  let frame
  function step(count, ...keys) {
    game.input(new Set(keys))
    const image = game.advance((count * 70224) / 4194304)
    if (image) frame = Buffer.from(image)
    return frame
  }
  function row(y) {
    // VRAM is inaccessible to the CPU during pixel transfer.
    for (let i = 0; i < 8 && read(0x9801) === 255; i++) game.advance(0.00003)
    const ids = Array.from({ length: 20 }, (_, x) => read(0x9800 + 32 * y + x))
    return String.fromCharCode(...ids)
      .replaceAll('\0', ' ')
      .trim()
  }
  step(60)
  return { step, row, close: game.close }
}
