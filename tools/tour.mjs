// Give each studio interaction time to read, then dissolve into the actual ROM.
import { execFileSync } from 'node:child_process'
import { boot } from '../games/harness.mjs'
import { demoInput, demoScreen, frameSeconds, gridFrames, playAt } from '../src/games/demo.js'

const fps = 30
const fade = 0.3
const duration = 45

// [start, end, extra seconds] in the 25-second source clips. Leave gaps at normal
// speed for the pointer, clicks, scrolls and the final dissolve into gameplay.
const readingTime = [
  [1.2, 3.5, 1.2], // Type the idea
  [4.1, 4.3, 0.3], // Plan first
  [5.9, 6.2, 0.6], // First question
  [6.2, 7.2, 0.4],
  [7.23, 7.3, 0.75], // Completed answer
  [8.1, 8.5, 0.6], // Second question
  [8.5, 9.45, 0.4],
  [9.5, 9.6, 0.75], // Completed answer
  [10.6, 11.6, 5], // Read the brief before Approve
  [13.2, 14.2, 0.7], // Compare covers
  [15.5, 16, 0.3], // Port Azure
  [17.2, 17.9, 0.5], // Confirm
  [19.5, 23.4, 2.6], // Follow all four build tasks
  [23.9, 24.05, 0.9], // Finished cartridge
]

// Each interval adds its delay gradually, then keeps it for all later frames.
const delay = readingTime
  .map(([start, end, extra]) => `${extra}*clip((T-${start})/(${end}-${start}),0,1)`)
  .join('+')

// Hold the starting grid during the fade so the shared input clock starts exactly at Play.
async function gameplay() {
  const game = await boot('apex-sprint-gp')
  const frames = []
  let frame = 0
  let pixels = game.step(0)
  try {
    for (let i = -Math.round(fade * fps); i < (duration - playAt) * fps; i++) {
      const end = gridFrames + Math.max(0, Math.round(i / fps / frameSeconds))
      while (frame < end) {
        pixels = game.step(1, ...demoInput(frame++))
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
    `[0:v]setpts='PTS+(${delay})/TB',fps=${fps},format=yuv444p[studio]`,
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
    '-map', '[tour]', '-an', '-c:v', 'libx264', '-threads', '4', '-pix_fmt', 'yuv420p', '-crf', '21',
    '-g', String(fps * 2), '-force_key_frames', [0, 7, 23, 31, playAt].join(','), '-movflags', '+faststart',
    'assets/studio/tour' + suffix + '.mp4',
  ], { input, stdio: ['pipe', 'inherit', 'inherit'] })
}

const input = await gameplay()
render(false, input)
render(true, input)
