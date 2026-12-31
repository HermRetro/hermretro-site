// Binjgb's bitmask can signal video, audio and the tick target together.
const FRAME = 1,
  AUDIO = 2,
  UNTIL = 4
const TICKS_PER_SECOND = 4194304
export const frameSeconds = 70224 / TICKS_PER_SECOND
const SAMPLES = 1024

export function cartridge(module, bytes, rate = 48000) {
  const ptr = module._malloc(bytes.length)
  if (!ptr) throw Error('ROM allocation failed')
  module.HEAPU8.set(bytes, ptr)
  const core = module._emulator_new_simple(ptr, bytes.length, rate, SAMPLES, 0)
  if (!core) {
    module._free(ptr)
    throw Error('Invalid cartridge')
  }
  const joypad = module._joypad_new()
  module._emulator_set_default_joypad_callback(core, joypad)
  const keys = ['left', 'right', 'up', 'down', 'A', 'B', 'start', 'select']
  const video = module._get_frame_buffer_ptr(core)
  const audio = module._get_audio_buffer_ptr(core)
  let time = module._emulator_get_ticks_f64(core)
  return {
    input(buttons) {
      for (const key of keys) module['_set_joyp_' + key](core, buttons.has(key) ? 1 : 0)
    },
    advance(seconds, onAudio) {
      time += seconds * TICKS_PER_SECOND
      let render = false
      for (;;) {
        const event = module._emulator_run_until_f64(core, Math.floor(time))
        if (event & FRAME) render = true
        if (event & AUDIO) onAudio?.(module.HEAPU8.subarray(audio, audio + SAMPLES * 2))
        if (event & UNTIL) break
        if (!(event & (FRAME | AUDIO))) throw Error('Emulation interrupted')
      }
      if (render) return new Uint8ClampedArray(module.HEAP8.buffer, video, 160 * 144 * 4)
    },
    close() {
      // The core frees its ROM as well.
      module._emulator_delete(core)
      module._joypad_delete(joypad)
    },
  }
}

// Binjgb calls this global on serial writes during GB Studio startup.
// These cartridges are single-player, with no link cable attached.
export const linkCable = { serialCallback() {} }

function loadScript() {
  return new Promise((resolve, reject) => {
    window['emulator'] = linkCable
    const script = document.createElement('script')
    script.src = '/player/binjgb.js'
    const failed = () => {
      script.remove()
      reject(Error('Player unavailable'))
    }
    script.onload = () => {
      const init = window['Binjgb']
      if (typeof init === 'function') resolve(init)
      else failed()
    }
    script.onerror = failed
    document.head.append(script)
  })
}

async function loadBinary(signal) {
  const response = await fetch('/player/binjgb.wasm', { signal })
  if (!response.ok) throw Error('Player unavailable')
  // Binjgb rejects a second, internal promise if given a truncated file or HTML fallback.
  const bytes = await response.arrayBuffer()
  if (!WebAssembly.validate(bytes)) throw Error('Player unavailable')
  return bytes
}

// The core is shared across cartridges. A retry after a failed WASM fetch
// can still use the first script, even if it hasn't finished loading.
let initializer, pending
export function loadCore() {
  if (!pending) {
    const controller = new AbortController()
    initializer ??= loadScript().catch((error) => {
      initializer = null
      throw error
    })
    pending = Promise.all([initializer, loadBinary(controller.signal)])
      .then(([init, wasmBinary]) => init({ wasmBinary }))
      .catch((error) => {
        controller.abort()
        pending = null
        throw error
      })
  }
  return pending
}

export async function loadGame(slug, signal) {
  const [module, response] = await Promise.all([loadCore(), fetch('/roms/' + slug + '.gbc', { signal })])
  if (!response.ok) throw Error('Cartridge unavailable')
  const bytes = new Uint8Array(await response.arrayBuffer())
  signal.throwIfAborted()
  // A static host can return its HTML fallback for a missing asset.
  if (bytes[0x143] !== 0xc0 || bytes[0x148] > 3 || bytes.length !== 32768 * 2 ** bytes[0x148])
    throw Error('Invalid cartridge')
  return cartridge(module, bytes)
}

export function sound() {
  const context = new AudioContext({ sampleRate: 48000 })
  let next = 0
  return {
    push(data) {
      if (context.state !== 'running') return
      const buffer = context.createBuffer(2, SAMPLES, 48000)
      for (let side = 0; side < 2; side++) {
        const channel = buffer.getChannelData(side)
        for (let i = 0; i < SAMPLES; i++) channel[i] = data[2 * i + side] / 510
      }
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      next = Math.max(next, context.currentTime + 0.015)
      source.start(next)
      next += buffer.duration
    },
    close() {
      void context.close()
    },
  }
}
