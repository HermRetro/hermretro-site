import { $ } from '../shared.js'
import { catalogue } from './catalogue.js'
import { bookmark, genreLink, watchSaved } from './cards.js'
import { browse } from './browse.js'

function revalidate({ games, revision, page = 0 }, update) {
  // Keep the cards and pending artwork for unchanged games. Details always load a
  // single listing separately, so a refresh never replaces a running cartridge.
  let pending
  let delay = 30_000
  let timer
  function schedule() {
    clearTimeout(timer)
    if (!document.hidden) timer = setTimeout(refresh, delay * (1 + Math.random() / 5))
  }
  async function refresh() {
    clearTimeout(timer)
    if (document.hidden || pending) return
    await read(page, true)
  }
  async function read(target, background) {
    clearTimeout(timer)
    const task = { target, background }
    pending = task
    if (background) delay = Math.min(240_000, delay * 2)
    try {
      const next = await catalogue(null, background ? revision : '', target)
      if (pending !== task || !next) return
      delay = 30_000
      revision = next.revision
      page = next.page ?? 0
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
      pending = undefined
      update({ ...next, games })
    } catch {
      if (!background && pending === task) {
        $('#state').textContent = 'Discover unavailable'
        $('#state').hidden = false
        $('#reload').hidden = false
      }
    } finally {
      if (pending === task) pending = undefined
      if (!pending) schedule()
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
  return (target) => {
    // A full snapshot serves every sort and filter locally. While a full
    // index is in flight, typing never starts another network request.
    if (!page || page === target) {
      if (pending && !pending.background) {
        pending = undefined
        schedule()
      }
      return true
    }
    if (pending?.target !== target) void read(target, false)
    return false
  }
}

function initialPage(params) {
  if (params.has('q') || params.has('genre') || params.has('tab') || params.has('sort')) return 0
  return Math.max(1, Math.min(1000, parseInt(params.get('page'), 10) || 1))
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
      const snapshot = await catalogue(null, '', initialPage(url.searchParams))
      const usePage = revalidate(snapshot, (next) => update(next))
      const update = browse(snapshot, usePage)
    } else {
      const [snapshot, { detail }] = await Promise.all([catalogue(id), import('./detail.js')])
      const game = snapshot.games.find((item) => item.id === id)
      if (!game) {
        state.textContent = 'Game unavailable'
        return
      }
      detail(game, snapshot.batchArtwork)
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
