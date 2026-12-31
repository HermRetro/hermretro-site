import { $ } from '../shared.js'
import { catalogue, artwork, romBytes, report, licenseUrl } from './catalogue.js'
import { gameFrame, playCartridge, player } from '../games/player.js'
import { cartridge, loadCore } from '../games/emulator.js'
import shell from '../../assets/cartridge.png'
import finish from '../../assets/nous-black.webp'

function setupPlayer(game) {
  // A dialog cannot itself go fullscreen. Its contents must stay above the modal backdrop.
  const viewport = document.createElement('div')
  viewport.className = 'viewport'
  viewport.append(...player.children)
  player.append(viewport)
  const expand = document.createElement('button')
  expand.id = 'fullscreen'
  $('#download').replaceWith(expand)
  $('#player .pointer-tip').remove()
  $('#player .close').onclick = () => player.close()

  function resize(full) {
    player.classList.toggle('expanded', full)
    expand.textContent = full ? 'Exit full screen' : 'Full screen'
    $('#player canvas').focus({ preventScroll: true })
  }
  resize(false)
  const exit = () => {
    resize(false)
    if (document.fullscreenElement) void document.exitFullscreen()
  }
  expand.onclick = () => {
    if (player.classList.contains('expanded')) return exit()
    resize(true)
    // Keep the viewport layout on phones without the Fullscreen API.
    if (document.fullscreenEnabled) viewport.requestFullscreen().catch(() => {})
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) resize(false)
  })
  player.oncancel = (event) => {
    if (!player.classList.contains('expanded')) return
    event.preventDefault()
    exit()
  }
  let frame, last
  function tick(now) {
    if (!player.open) return
    if (!document.hidden && last) gameFrame(Math.min((now - last) / 1000, 0.05))
    last = now
    frame = requestAnimationFrame(tick)
  }
  player.onclose = () => {
    cancelAnimationFrame(frame)
    exit()
  }
  let verified, pending
  // A download can outlive the player. Cancel a read only when its last caller leaves.
  async function bytes(signal) {
    signal?.throwIfAborted()
    if (verified) {
      const snapshot = await catalogue(game.id)
      signal?.throwIfAborted()
      if (
        !snapshot?.games.some(
          (item) =>
            item.id === game.id && item.commit === game.commit && item.rom.sha256 === game.rom.sha256,
        )
      )
        throw Error('Game unavailable')
      return verified
    }
    if (!pending) {
      const controller = new AbortController()
      pending = { controller, readers: 0, promise: romBytes(game, controller.signal) }
    }
    const read = pending
    read.readers++
    function leave() {
      if (--read.readers || pending !== read) return
      pending = null
      if (!verified) read.controller.abort()
    }
    signal?.addEventListener('abort', leave, { once: true })
    try {
      const data = await read.promise
      signal?.throwIfAborted()
      verified = data
      return data
    } finally {
      signal?.removeEventListener('abort', leave)
      if (!signal?.aborted) leave()
    }
  }
  $('#play').onclick = () => {
    $('#problem').textContent = ''
    playCartridge({
      title: game.title,
      finish,
      async load(signal) {
        const [module, data] = await Promise.all([loadCore(), bytes(signal)])
        signal.throwIfAborted()
        return cartridge(module, data)
      },
    })
    last = 0
    frame = requestAnimationFrame(tick)
  }

  const save = $('#save')
  save.onclick = async () => {
    save.disabled = true
    $('#problem').textContent = ''
    try {
      const data = await bytes()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
      link.download = game.repository.split('/')[1] + (game.rom.path.endsWith('.gb') ? '.gb' : '.gbc')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    } catch {
      $('#problem').textContent = 'ROM unavailable or unverified'
    } finally {
      save.disabled = false
    }
  }
}

function gallery(game, batch) {
  $('#shell').src = shell
  const zoom = $('#zoom')
  zoom.onclick = () => zoom.close()
  const signal = new AbortController().signal
  artwork($('#cover'), game.id, game.cover, signal, batch)
  game.screenshots.forEach(async (asset, i) => {
    const button = document.createElement('button')
    const image = new Image(160, 144)
    image.alt = ''
    button.disabled = true
    button.setAttribute('aria-label', 'View screenshot ' + (i + 1))
    button.append(image)
    $('#gallery').append(button)
    if (!(await artwork(image, game.id, asset, signal, batch))) return
    button.disabled = false
    button.onclick = () => {
      $('#zoom img').src = image.src
      zoom.showModal()
    }
  })
}

function reporting(id) {
  const dialog = $('#report')
  const flag = $('#flag')
  const send = $('#report [type=submit]')
  const error = $('#report [role=alert]')
  flag.onclick = () => dialog.showModal()
  $('.cancel').onclick = () => dialog.close()
  $('form').onsubmit = async (event) => {
    event.preventDefault()
    const details = $('#details').value.trim()
    send.disabled = true
    error.textContent = ''
    try {
      await report(id, $('#reason').value, details)
      dialog.close()
      flag.textContent = 'Report sent'
      flag.disabled = true
    } catch {
      error.textContent = 'Report failed. Try again.'
      send.disabled = false
    }
  }
}

export function detail(game, batchArtwork) {
  document.title = game.title + ' – HermRetro Discover'
  $('#title').textContent = game.title
  $('#description').textContent = game.description
  $('#category').textContent = game.genre
  $('#version').textContent = 'v' + game.version
  $('#creator').textContent = '@' + game.creator
  $('#creator').href = '?q=' + encodeURIComponent('@' + game.creator)
  $('#license').href = licenseUrl(game)
  if (!import.meta.env.COMING_SOON)
    $('#github').href = 'https://github.com/' + game.repository + '/tree/' + game.commit
  $('details').hidden = !game.changelog.trim()
  $('#changes').textContent = game.changelog
  $('#detail').hidden = false
  gallery(game, batchArtwork ? 'gallery' : false)
  setupPlayer(game)
  reporting(game.id)
}
