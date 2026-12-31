// Render the website's own scenery, sprites and typeface at social card and icon sizes.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({ contentType: 'text/html', body: '<div id="F"><canvas></canvas></div>' })
    return route.fulfill({ path: '.' + path })
  })
  await page.goto('https://art.test/')
  const rows = JSON.parse(await readFile('src/character/portrait.json', 'utf8'))
  const images = await page.evaluate(async (rows) => {
    const { sunset, shiftSky } = await import('/src/scene/sunset.js')
    const { coinsArt } = await import('/src/scene/coins.js')
    const { canvas, sprite } = await import('/src/pixels.js')
    const font = new FontFace('HR', 'url(/assets/hermretro-pixel.ttf)')
    document.fonts.add(await font.load())
    const girl = sprite(rows, { K: '#000', W: '#fff' })
    const context = (width, height) => {
      const ctx = canvas(width, height).getContext('2d')
      ctx.imageSmoothingEnabled = false
      return ctx
    }
    const out = {}
    function save(name, ctx) {
      out[name] = ctx.canvas.toDataURL().split(',')[1]
    }
    const icon = new Image(48, 48)
    icon.src = '/assets/hermretro-icon.svg'
    await icon.decode()
    const favicon = context(48, 48)
    favicon.drawImage(icon, 0, 0, 48, 48)
    save('favicon', favicon)

    const head = context(48, 48)
    head.drawImage(girl, 0, 0, 48, 46, 0, 1, 48, 46)
    const tile = context(180, 180)
    tile.fillStyle = '#1c244a'
    tile.fillRect(0, 0, 180, 180)
    tile.drawImage(head.canvas, 18, 18, 144, 144)
    save('apple-touch-icon', tile)

    function landscape(pad) {
      sunset({ phone: false, pad, rise: 0 })
      shiftSky(0, 0)
      const scene = context(512 + 2 * pad, 320)
      scene.drawImage(document.querySelector('#F canvas'), 0, 0)
      scene.translate(pad, 0)
      scene.save()
      scene.translate(247, 205)
      scene.scale(-1, 1)
      scene.drawImage(girl, 0, 0)
      scene.restore()
      for (let i = 0; i < 3; i++) scene.drawImage(coinsArt[0], 273 + i * 22, 253 - i * 7)
      return scene
    }
    // Extra scenery keeps the full height of the 404 illustration on ultrawide displays.
    save('sunset', landscape(384))
    const scene = landscape(0)
    const card = context(1200, 630)
    card.drawImage(scene.canvas, 0, 36, 512, 269, 0, 0, 1200, 630)
    function line(text, y, size, accent = '') {
      card.font = size + 'px HR'
      card.fillStyle = '#131733'
      card.fillText(text + accent, 74, y + 7)
      card.fillStyle = '#fff6d9'
      card.fillText(text, 74, y)
      card.fillStyle = '#ffcf8d'
      card.fillText(accent, 74 + card.measureText(text).width, y)
    }
    line('HERM', 108, 54, 'RETRO')
    line('MAKE YOUR OWN', 236, 86)
    line('', 333, 86, 'GAME BOY GAME')
    save('hermretro', card)

    const status = 'COMING SOON'
    card.font = '54px HR'
    const width = Math.ceil(card.measureText(status).width) + 40
    card.fillStyle = '#131733'
    card.fillRect(74, 376, width, 67)
    card.fillRect(81, 369, width - 14, 81)
    card.fillStyle = '#ffcf8d'
    card.fillText(status, 94, 429)
    save('hermretro-coming-soon', card)
    return out
  }, rows)
  for (const [name, data] of Object.entries(images))
    await writeFile('public/' + name + '.png', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
