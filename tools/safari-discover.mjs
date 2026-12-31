import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { COMING_SOON } from '../vite.config.js'

const api = 'https://discover.hermretro.com'
const site = 'https://hermretro.com'
const id = '1494730904'
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

// The public service permits the production origin only. Take a read-only snapshot
// of one approved release and serve those exact bytes on loopback for Safari.
async function snapshot() {
  async function read(path) {
    const response = await fetch(api + path, {
      headers: { Origin: site },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('access-control-allow-origin'), site)
    return response
  }
  const catalogue = await (await read('/catalogue.json')).json()
  assert.equal(catalogue.format, 1)
  const game = catalogue.games.find((item) => item.id === id)
  assert.equal(game?.repository, 'ThePickle31/Apex-Sprint-GP')
  assert.equal(game.title, 'Apex Sprint GP')
  assert.ok(game.screenshots.length >= 1 && game.screenshots.length <= 3)
  const files = new Map([['/catalogue.json', JSON.stringify({ format: 1, games: [game] })]])
  await Promise.all(
    [game.cover, game.rom, ...game.screenshots].map(async ({ sha256 }) => {
      assert.match(sha256, /^[a-f0-9]{64}$/)
      const path = '/assets/' + id + '/' + sha256
      const bytes = Buffer.from(await (await read(path)).arrayBuffer())
      assert.equal(hash(bytes), sha256, path)
      files.set(path, bytes)
    }),
  )
  console.log('Verified live listing, assets and allowed origin', game.commit, game.rom.sha256)
  return { game, files }
}

export async function checkDiscover(driver, find, click) {
  const { game, files } = await snapshot()
  const outDir = mkdtempSync(join(tmpdir(), 'hermretro-safari-'))
  const requests = []
  let server
  try {
    await build({
      mode: 'discover',
      build: { outDir },
      logLevel: 'error',
      plugins: [
        {
          name: 'safari-catalogue',
          transform(code, path) {
            if (path.endsWith('/src/discover/catalogue.js')) return code.replace(api, '/_snapshot')
          },
        },
      ],
    })
    server = await preview({
      build: { outDir },
      preview: { host: '127.0.0.1', port: 0 },
      plugins: [
        {
          name: 'safari-snapshot',
          configurePreviewServer({ middlewares }) {
            middlewares.use('/_snapshot', (req, res) => {
              const path = req.url.split('?')[0]
              if (req.method !== 'GET' || !files.has(path)) return res.writeHead(404).end()
              requests.push(req.url)
              res.setHeader(
                'Content-Type',
                path === '/catalogue.json' ? 'application/json' : 'application/octet-stream',
              )
              res.end(files.get(path))
            })
          },
        },
      ],
    })
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port
    const wait = (script, message) => driver.wait(() => driver.executeScript(script), 15000, message)
    await driver.get(origin + '/discover/')
    await find('#grid img[src]')
    await (await find('input[type=search]')).sendKeys('@ThePickle31')
    await wait(
      "return new URL(location.href).searchParams.get('q') === '@ThePickle31'",
      'Creator search',
    )
    await click('#grid a')
    assert.equal(
      await (await find('#detail:not([hidden]) #title')).getAttribute('textContent'),
      game.title,
    )
    assert.equal(await driver.getCurrentUrl(), origin + '/discover/?game=' + id)
    if (COMING_SOON) {
      assert.equal(await driver.executeScript("return document.querySelector('#github')"), null)
    } else {
      assert.equal(
        await (await find('#github')).getAttribute('href'),
        'https://github.com/' + game.repository + '/tree/' + game.commit,
      )
    }
    await wait(
      `return document.querySelectorAll('#gallery button:enabled').length === ${game.screenshots.length}
      && document.querySelector('#cover').naturalWidth === 160`,
      'Decoded cover and screenshots',
    )
    await click('#gallery button')
    await find('#zoom[open] img')
    await click('#zoom .close')
    await wait("return !document.querySelector('#zoom').open", 'Close screenshot')
    await click('#flag')
    await click('#report .cancel')
    await wait("return !document.querySelector('#report').open", 'Cancel report')
    const reads = () => requests.filter((path) => path.endsWith(game.rom.sha256)).length
    assert.equal(reads(), 0)
    console.log('Passed navigation, search, pinned source, gallery and report cancellation')

    // Observe the actual frame submitted to the 2D context. Safari can restrict
    // canvas readback even while the WebAssembly player is rendering normally.
    await driver.executeScript(function () {
      const context = document.querySelector('#player canvas').getContext('2d')
      const paint = context.putImageData
      window.renderedFrames = 0
      context.putImageData = function (frame, ...args) {
        paint.call(this, frame, ...args)
        if (window.renderedFrames || new Set(frame.data).size > 5) window.renderedFrames++
      }
    })
    await click('#play')
    await find('#player[data-state=playing] canvas')
    await wait('return window.renderedFrames > 1', 'Rendered cartridge frames')
    console.log('Passed cartridge startup and frame rendering')

    const failures = []
    async function check(name, run) {
      try {
        await run()
        console.log('Passed', name)
      } catch (error) {
        console.error('Failed', name, error)
        failures.push(error)
      }
    }
    await check('keyboard input', async () => {
      await driver.actions().keyDown('z').perform()
      try {
        await find('#action.pressed')
      } finally {
        await driver.actions().keyUp('z').perform()
      }
    })
    await check('full screen', async () => {
      await click('#fullscreen')
      await wait(
        `return document.querySelector('#player').classList.contains('expanded')
          && (!document.fullscreenEnabled || document.fullscreenElement?.contains(document.querySelector('canvas')))`,
        'Full screen',
      )
      await click('#fullscreen')
      await wait(
        "return !document.fullscreenElement && !document.querySelector('#player.expanded')",
        'Exit full screen',
      )
    })
    await click('#player .close')
    await wait("return !document.querySelector('#player').open", 'Close player')
    console.log('Passed player dismissal')

    const downloads = join(homedir(), 'Downloads')
    const filename = 'Apex-Sprint-GP.gbc'
    assert.ok(!readdirSync(downloads).includes(filename), 'Expected a clean Downloads folder')
    await click('#save')
    await driver.wait(() => readdirSync(downloads).includes(filename), 15000, 'Saved ROM')
    assert.equal(hash(readFileSync(join(downloads, filename))), game.rom.sha256)
    assert.equal(reads(), 1)
    console.log('Passed download filename, SHA-256 and single ROM read')
    if (failures.length) throw new AggregateError(failures, 'Player checks failed')
  } finally {
    await server?.close()
    const output = readdirSync(outDir)
    assert.ok(!output.length || output.includes('index.html'))
    rmSync(outDir, { recursive: true })
  }
}
