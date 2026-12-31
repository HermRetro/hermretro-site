import { $ } from '../shared.js'
import { catalogue } from './catalogue.js'
import { bookmark, genreLink, watchSaved } from './cards.js'
import { browse } from './browse.js'

function revalidate({ games, revision }, update) {
  // Keep the cards and pending artwork for unchanged games. Details always load a
  // single listing separately, so a refresh never replaces a running cartridge.
  let loading = false
  let delay = 30_000
  let timer
  function schedule() {
    clearTimeout(timer)
    if (!document.hidden) timer = setTimeout(refresh, delay * (1 + Math.random() / 5))
  }
  async function refresh() {
    clearTimeout(timer)
    if (document.hidden || loading) return
    loading = true
    delay = Math.min(240_000, delay * 2)
    try {
      const next = await catalogue(null, revision)
      if (!next) return
      delay = 30_000
      revision = next.revision
      const previous = new Map(games.map((game) => [game.id, game]))
      games = next.games.map((game) => {
        const old = previous.get(game.id)
        return old &&
          old.title === game.title &&
          old.repository === game.repository &&
          old.genre === game.genre &&
          old.cover.sha256 === game.cover.sha256
          ? old
          : game
      })
      update(games, next.batchCovers)
    } catch {
      // Keep the last successful list through a temporary outage.
    } finally {
      loading = false
      schedule()
    }
  }
  // Some browsers focus the window as the first control receives focus on load.
  let away = false
  window.addEventListener('blur', () => {
    away = true
  })
  window.addEventListener('focus', () => {
    if (away) void refresh()
    away = false
  })
  document.addEventListener('visibilitychange', () => {
    away = false
    void refresh()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void refresh()
  })
  schedule()
}

async function init() {
  const url = new URL(location.href)
  const id = url.searchParams.get('game')
  const state = $('#state')
  const back = $('#back')
  $('#reload').onclick = () => location.reload()
  if (id !== null) {
    back.hidden = false
    $('#search').onkeydown = (event) => {
      if (event.key === 'Enter') location.assign('?q=' + encodeURIComponent(event.currentTarget.value))
    }
    if (document.referrer) {
      const from = new URL(document.referrer)
      if (
        from.origin === url.origin &&
        from.pathname === '/discover/' &&
        !from.searchParams.has('game')
      ) {
        back.href = from.href
      }
    }
  }
  try {
    if (id === null) {
      // Capture searches typed while the first catalogue request is in flight.
      $('#search').oninput = (event) =>
        history.replaceState(null, '', '?q=' + encodeURIComponent(event.currentTarget.value))
      const snapshot = await catalogue()
      const update = browse(snapshot)
      revalidate(snapshot, update)
    } else {
      const [snapshot, { detail }] = await Promise.all([catalogue(id), import('./detail.js')])
      const game = snapshot.games.find((item) => item.id === id)
      if (!game) {
        state.textContent = 'Game unavailable'
        return
      }
      detail(game)
      watchSaved(() => {})
      $('#category').href = genreLink(game.genre)
      $('#detail .actions').append(bookmark(game, () => {}))
      state.hidden = true
    }
  } catch {
    state.hidden = false
    state.textContent = 'Discover unavailable'
    $('#reload').hidden = false
  }
}
init()
