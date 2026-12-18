import { $ } from '../shared.js'
import { artwork, catalogue, genres } from './catalogue.js'

const params = new URLSearchParams(location.search)
const id = params.get('game')
const pageSize = 20

function browse({ games, revision, batchCovers = false }) {
  const search = $('input')
  const genre = $('#genre')
  const sort = $('#sort')
  const grid = $('#grid')
  const previous = $('#previous')
  const next = $('#next')
  const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
  const byTitle = (a, b) => order.compare(a.title, b.title)
  const byCreator = (a, b) => order.compare(a.creator, b.creator) || byTitle(a, b)
  const byReverse = (a, b) => byTitle(b, a)
  for (const name of genres) genre.add(new Option(name))
  search.value = (params.get('q') || '').slice(0, 100)
  genre.value = params.get('genre') || ''
  sort.value = params.get('sort') || 'title'
  if (!sort.value) sort.value = 'title'
  if (!genre.value) genre.value = ''

  let page = Number.parseInt(params.get('page'), 10) || 1
  const covers = new Map()
  const cards = new Map()
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !entry.target.isConnected) continue
        observer.unobserve(entry.target)
        const game = covers.get(entry.target)
        if (game)
          artwork(entry.target, game.id, game.cover, cards.get(game).controller.signal, batchCovers)
      }
    },
    { rootMargin: '180px' },
  )

  function render() {
    const text = search.value.trim().toLowerCase()
    const query = text.replace(/^@/, '')
    const matches = games.filter(
      (game) =>
        (!genre.value || genre.value === game.genre) &&
        (game.title.toLowerCase().includes(text) || game.creator.toLowerCase().includes(query)),
    )
    matches.sort(sort.value === 'creator' ? byCreator : sort.value === 'reverse' ? byReverse : byTitle)
    const total = Math.ceil(matches.length / pageSize)
    page = Math.max(1, Math.min(page, total))
    const url = new URL('/discover/', location.origin)
    if (search.value) url.searchParams.set('q', search.value)
    if (genre.value) url.searchParams.set('genre', genre.value)
    if (sort.value !== 'title') url.searchParams.set('sort', sort.value)
    if (page > 1) url.searchParams.set('page', String(page))
    if (url.href !== location.href) history.replaceState(null, '', url)
    $('#count').textContent = matches.length
      ? matches.length + (matches.length === 1 ? ' game' : ' games')
      : 'No games found'
    const visible = matches.slice((page - 1) * pageSize, page * pageSize)
    // Keep matching covers in place as the search narrows.
    for (const [game, card] of cards) {
      if (visible.includes(game)) continue
      observer.unobserve(card.image)
      covers.delete(card.image)
      card.controller.abort()
      card.link.remove()
      cards.delete(game)
    }
    const focused = document.activeElement
    for (const [index, game] of visible.entries()) {
      if (cards.has(game)) {
        const { link } = cards.get(game)
        if (grid.children[index] !== link) grid.insertBefore(link, grid.children[index] ?? null)
        continue
      }
      const link = document.createElement('a')
      link.href = '?game=' + game.id
      const image = new Image(160, 144)
      image.alt = ''
      const label = document.createElement('strong')
      label.textContent = game.title
      const creator = document.createElement('span')
      creator.textContent = '@' + game.creator
      link.append(image, label, creator)
      grid.insertBefore(link, grid.children[index] ?? null)
      cards.set(game, { link, image, controller: new AbortController() })
      covers.set(image, game)
      observer.observe(image)
    }
    if (focused instanceof HTMLElement && grid.contains(focused) && document.activeElement !== focused)
      focused.focus({ preventScroll: true })
    $('#pages').hidden = total <= 1
    $('#pages span').textContent = page + ' / ' + total
    previous.disabled = page === 1
    next.disabled = page === total
  }

  function turn(delta) {
    page += delta
    render()
    $('#browse').scrollIntoView()
    grid.firstChild.focus({ preventScroll: true })
  }
  previous.onclick = () => turn(-1)
  next.onclick = () => turn(1)
  function filter() {
    page = 1
    render()
  }
  search.oninput = filter
  genre.onchange = filter
  sort.onchange = filter
  $('#browse').hidden = false
  render()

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
      batchCovers = next.batchCovers
      revision = next.revision
      const previous = new Map(games.map((game) => [game.id, game]))
      games = next.games.map((game) => {
        const old = previous.get(game.id)
        return old &&
          old.title === game.title &&
          old.creator === game.creator &&
          old.genre === game.genre &&
          old.cover.sha256 === game.cover.sha256
          ? old
          : game
      })
      render()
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
  const state = $('#state')
  $('#back').hidden = id === null
  $('#headline').hidden = id !== null
  if (id && document.referrer) {
    const from = new URL(document.referrer)
    if (
      from.origin === location.origin &&
      from.pathname === '/discover/' &&
      !from.searchParams.has('game')
    )
      $('#back').href = from.href
  }
  try {
    const snapshot = await catalogue(id)
    if (id === null) browse(snapshot)
    else {
      const game = snapshot.games.find((item) => item.id === id)
      if (!game) {
        state.textContent = 'Game unavailable'
        return
      }
      const { detail } = await import('./detail.js')
      detail(game)
    }
    state.hidden = true
  } catch {
    state.textContent = 'Discover unavailable'
    $('#reload').hidden = false
    $('#reload').onclick = () => location.reload()
  }
}
init()
