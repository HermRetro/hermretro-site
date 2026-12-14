// Keep the studio recording intact until the click on Play, then dissolve into the actual ROM.
import { execFileSync } from 'node:child_process'
import { boot } from '../games/harness.mjs'
import { demoInput, demoScreen, frameSeconds, playAt } from '../src/games/demo.js'

const fps = 30
const fade = 0.3
const duration = 30

// Hold the opening pond during the fade so the shared input clock starts exactly at Play.
async function gameplay() {
  const game = await boot('frog-post')
  const frames = []
  let frame = 0
  let pixels = game.step(0)
  try {
    for (let i = -Math.round(fade * fps); i < (duration - playAt) * fps; i++) {
      const end = Math.round(i / fps / frameSeconds)
      while (frame < end) {
        const key = demoInput(frame++)
        pixels = game.step(1, ...(key ? [key] : []))
      }
      frames.push(pixels)
    }
    return Buffer.concat(frames)
  } finally {
    game.close()
  }
}

function render(phone, input) {
  const source = phone ? 'phone' : 'desktop'
  const suffix = phone ? '-phone' : ''
  const { x, y, width, height } = demoScreen(phone)
  const filters = [
    `[0:v]fps=${fps},format=yuv444p[studio]`,
    `[1:v]scale=${width}:${height}:flags=neighbor,format=yuv444p,` +
      'pad=iw+8:ih+8:4:4:color=0x524661,' +
      `pad=${phone ? 512 : 1432}:828:${x - 4}:${y - 4}:color=0x141429,` +
      `setsar=1,fps=${fps}[game]`,
    `[studio][game]xfade=transition=fade:duration=${fade}:offset=${playAt - fade}[tour]`,
  ]
  // prettier-ignore
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-i', 'assets/tour/' + source + '.mp4',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '160x144', '-r', String(fps), '-i', 'pipe:0',
    '-filter_complex', filters.join(';'),
    '-map', '0:v', '-frames:v', '1', 'assets/studio/idea' + suffix + '.png',
    '-map', '[tour]', '-an', '-c:v', 'libx264', '-threads', '4', '-pix_fmt', 'yuv420p', '-crf', '17',
    '-g', String(fps * 2), '-force_key_frames', '0,5.5,13,19.5,25', '-movflags', '+faststart',
    'assets/studio/tour' + suffix + '.mp4',
  ], { input, stdio: ['pipe', 'inherit', 'inherit'] })
}

const input = await gameplay()
render(false, input)
render(true, input)
