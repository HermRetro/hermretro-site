import { $, all } from '../shared.js'
import { genres } from './catalogue.js'
import { cardPool, creatorLink, gameLink, genreLink, isSaved, watchSaved } from './cards.js'

const pageSize = 20
const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
const byTitle = (a, b) => order.compare(a.title, b.title)
const compare = {
  title: byTitle,
  reverse: (a, b) => byTitle(b, a),
  creator: (a, b) => order.compare(a.creator, b.creator) || byTitle(a, b),
}

function pages(page, count, turn) {
  const last = Math.ceil(count / pageSize)
  $('#pages').hidden = last <= 1
  if (last <= 1) return
  $('#previous').disabled = page === 1
  $('#next').disabled = page === last
  $('#previous').onclick = () => turn(page - 1)
  $('#next').onclick = () => turn(page + 1)
  $('#range').textContent =
    1 + (page - 1) * pageSize + '–' + Math.min(page * pageSize, count) + ' of ' + count
  const numbers = $('#numbers')
  numbers.replaceChildren()
  const start = Math.max(1, Math.min(page - 2, last - 4))
  for (let i = 1; i <= last; i++) {
    if (i > 1 && i < last && (i < start || i > start + 4)) {
      if (i === 2 || i === start + 5) numbers.append('…')
      continue
    }
    const button = document.createElement('button')
    button.textContent = String(i)
    button.dataset.page = String(i)
    button.setAttribute('aria-label', 'Page ' + i)
    if (i === page) button.setAttribute('aria-current', 'page')
    button.onclick = () => turn(i)
    numbers.append(button)
  }
}

function filters(changed) {
  const dialog = $('#filters-dialog')
  const panel = $('#genres')
  const entries = genres.map((name) => {
    const label = document.createElement('label')
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.value = name
    const count = document.createElement('span')
    count.setAttribute('aria-hidden', 'true')
    label.append(checkbox, name, count)
    $('#choices').append(label)
    return { checkbox, count }
  })
  function checked() {
    return entries.filter((e) => e.checkbox.checked).map((e) => e.checkbox.value)
  }
  function set(names) {
    for (const { checkbox } of entries) checkbox.checked = names.includes(checkbox.value)
    $('#clear-genres').hidden = !names.length
  }
  function change() {
    $('#clear-genres').hidden = !checked().length
    if (!dialog.open) changed()
  }
  panel.onchange = change
  $('#clear-genres').onclick = () => {
    set([])
    change()
  }
  let before = []
  const selected = () => (dialog.open ? before : checked())
  $('#filters-open').onclick = () => {
    before = selected()
    dialog.prepend(panel)
    dialog.showModal()
  }
  $('#apply').onclick = () => {
    dialog.close('apply')
    changed()
  }
  $('#cancel').onclick = () => dialog.close()
  dialog.onclose = () => {
    $('#browse aside').append(panel)
    if (dialog.returnValue !== 'apply') set(before)
    dialog.returnValue = ''
  }
  matchMedia('(max-width:760px)').addEventListener('change', () => {
    if (dialog.open) dialog.close()
  })
  function counts(totals) {
    for (const { checkbox, count } of entries) {
      const n = totals.get(checkbox.value) || 0
      count.textContent = n
      checkbox.disabled = !n && !checkbox.checked
    }
    const n = selected().length
    $('#filters-open span').textContent = n ? 'Genres (' + n + ')' : 'Genres'
  }
  return { selected, set, counts }
}

export function browse(snapshot, usePage) {
  let { games, batchCovers = false } = snapshot
  const search = $('#search'),
    sort = $('#sort'),
    grid = $('#grid')
  const facets = filters(filter)
  const pool = cardPool(savedChanged, (game) => go(creatorLink(game)))
  const links = {
    gameLink,
    genreLink,
    creatorLink,
    card: (game) => pool.card(game, batchCovers),
    thumbnail: (game) => pool.thumbnail(game, batchCovers),
  }
  let tab, layout, page, explorer
  let sorted = [],
    sortedBy
  const views = new Map()
  function savedChanged() {
    if (tab === 'saved') render()
  }
  watchSaved(savedChanged)

  function current() {
    const url = new URL('/discover/', location.origin)
    if (tab !== 'all') url.searchParams.set('tab', tab)
    if (tab !== 'explore') {
      if (search.value) url.searchParams.set('q', search.value)
      for (const name of facets.selected()) url.searchParams.append('genre', name)
      if (sort.value !== 'title') url.searchParams.set('sort', sort.value)
      if (layout === 'list') url.searchParams.set('layout', layout)
      if (page > 1) url.searchParams.set('page', page)
    }
    return url
  }
  function render() {
    const query = search.value.trim().toLowerCase()
    const selected = facets.selected()
    const paged = snapshot.page !== undefined
    if (paged) {
      page = Math.max(1, Math.min(page, Math.ceil(snapshot.total / pageSize)))
      const plain = tab === 'all' && !query && !selected.length && sort.value === 'title'
      if (!usePage(plain ? page : 0)) return false
    }
    $('#state').hidden = true
    $('#reload').hidden = true
    const focused = document.activeElement
    const active = tab === 'explore'
    $('.banner').hidden = active
    $('#browse').hidden = active
    $('#explore').hidden = !active
    for (const name of ['all', 'explore', 'saved']) {
      const link = $('#' + name + '-link')
      if (tab === name) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    if (active) {
      if (!explorer) {
        $('#state').hidden = false
        import('./explore.js')
          .then(({ explore }) => {
            explorer = explore
            $('#state').hidden = true
            if (tab === 'explore') {
              render()
              restore()
            }
          })
          .catch(() => {
            if (tab === 'explore') {
              $('#state').textContent = 'Discover unavailable'
              $('#reload').hidden = false
            }
          })
        return
      }
      $('#explore').classList.toggle('small', games.length <= 3)
      explorer($('#explore'), games, links)
    } else {
      $('#headline').textContent = tab === 'saved' ? 'Saved' : 'Discover'
      if (paged) {
        sorted = games
      } else if (sortedBy !== sort.value) {
        sortedBy = sort.value
        sorted = [...games].sort(compare[sortedBy])
      }
      const author = query.replace(/^@/, '')
      const counts = new Map()
      const matches = paged
        ? games
        : sorted.filter((game) => {
            if (tab === 'saved' && !isSaved(game)) return false
            if (
              query &&
              !game.title.toLowerCase().includes(query) &&
              !game.creator.toLowerCase().includes(author)
            )
              return false
            counts.set(game.genre, (counts.get(game.genre) || 0) + 1)
            return !selected.length || selected.includes(game.genre)
          })
      const total = paged ? snapshot.total : matches.length
      facets.counts(paged ? new Map(Object.entries(snapshot.genres)) : counts)
      $('#browse').classList.toggle('small', !paged && games.length <= 3 && !selected.length)
      $('#count').textContent = total ? total + (total === 1 ? ' game' : ' games') : 'No games found'
      $('#reset').hidden = !!matches.length || (!query && !selected.length)
      page = Math.max(1, Math.min(page, Math.ceil(total / pageSize)))
      grid.classList.toggle('list', layout === 'list')
      for (const button of all('[data-layout]'))
        button.setAttribute('aria-pressed', String(button.dataset.layout === layout))
      const visible = paged ? matches : matches.slice((page - 1) * pageSize, page * pageSize)
      visible.forEach((game, i) => {
        const node = links.card(game)
        if (grid.children[i] !== node) grid.insertBefore(node, grid.children[i] ?? null)
      })
      pages(page, total, turn)
    }
    pool.prune()
    if (focused instanceof HTMLElement && focused.isConnected && document.activeElement !== focused)
      focused.focus({ preventScroll: true })
    const url = current()
    if (url.href !== location.href) history.replaceState(history.state, '', url)
    return true
  }

  function restore() {
    if (history.state?.y) window.scrollTo(0, history.state.y)
  }
  function load() {
    turning = false
    const params = new URLSearchParams(location.search)
    tab = ['saved', 'explore'].includes(params.get('tab')) ? params.get('tab') : 'all'
    layout = params.get('layout') === 'list' ? 'list' : 'grid'
    page = parseInt(params.get('page'), 10) || 1
    search.value = (params.get('q') || '').slice(0, 100)
    facets.set(params.getAll('genre'))
    sort.value = params.get('sort') || 'title'
    if (!sort.value) sort.value = 'title'
    render()
    restore()
  }
  function remember() {
    const view = { url: location.href, y: window.scrollY }
    views.set(tab, view)
    history.replaceState({ y: view.y }, '', view.url)
  }
  function go(href, y = 0) {
    remember()
    history.pushState({ y }, '', href)
    window.scrollTo(0, 0)
    load()
  }
  function filter() {
    turning = false
    page = 1
    if (tab === 'explore') return go('?q=' + encodeURIComponent(search.value))
    render()
    if ($('#browse').getBoundingClientRect().top < 0) $('#browse').scrollIntoView()
  }
  function focusPage() {
    $('#browse').scrollIntoView()
    grid.querySelector('a')?.focus({ preventScroll: true })
  }
  let turning = false
  function turn(n) {
    page = n
    turning = render() === false
    if (!turning) focusPage()
  }
  for (const button of all('[data-layout]')) {
    button.onclick = () => {
      layout = button.dataset.layout
      render()
    }
  }
  $('#reset').onclick = () => {
    search.value = ''
    facets.set([])
    filter()
    search.focus()
  }
  search.oninput = () => {
    pool.typing()
    filter()
  }
  sort.onchange = filter
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element && event.target.closest('a')
    if (
      !link ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return
    if (link.origin !== location.origin || link.pathname !== '/discover/') return
    if (new URL(link.href).searchParams.has('game')) {
      remember()
      return
    }
    event.preventDefault()
    const view = views.get(link.id.replace('-link', ''))
    go(view?.url ?? link.href, view?.y)
  })
  window.addEventListener('popstate', load)
  load()
  return (next) => {
    snapshot = next
    games = next.games
    batchCovers = next.batchCovers
    sortedBy = null
    if (render() && turning) focusPage()
    turning = false
  }
}
