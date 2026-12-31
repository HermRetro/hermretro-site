import { $, all } from '../shared.js'
import { artwork } from './catalogue.js'

export const gameLink = (game) => '?game=' + game.id
export const genreLink = (genre) => (genre ? '?genre=' + encodeURIComponent(genre) : '/discover/')
export const creatorLink = (game) => '?q=' + encodeURIComponent('@' + game.creator)

const key = 'discover:saved'
const saved = new Set()
let temporary = false

function readSaved() {
  if (temporary) return
  try {
    const ids = JSON.parse(localStorage.getItem(key) || '[]')
    saved.clear()
    if (Array.isArray(ids))
      for (const id of ids) if (typeof id === 'string' && /^[1-9]\d{0,19}$/.test(id)) saved.add(id)
  } catch {
    // The buttons still work in this document with storage blocked.
  }
}

export function watchSaved(update) {
  const refresh = () => {
    readSaved()
    for (const button of all('.bookmark'))
      button.setAttribute('aria-pressed', saved.has(button.dataset.id))
    update()
  }
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === key) refresh()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh()
  })
  readSaved()
}

export const isSaved = (game) => saved.has(game.id)

export function bookmark(game, update) {
  const button = $('#bookmark').content.firstElementChild.cloneNode(true)
  button.dataset.id = game.id
  button.setAttribute('aria-label', 'Save ' + game.title)
  button.setAttribute('aria-pressed', isSaved(game))
  button.onclick = () => {
    readSaved()
    if (isSaved(game)) saved.delete(game.id)
    else saved.add(game.id)
    try {
      localStorage.setItem(key, JSON.stringify([...saved]))
    } catch {
      temporary = true
    }
    button.setAttribute('aria-pressed', isSaved(game))
    update()
  }
  return button
}

// Keep the same nodes (including pending image reads) when a card changes position.
export function cardPool(onSave, onCreator) {
  const cards = new Map()
  const waiting = new WeakMap()
  const pending = new Set()
  let timer
  function start(image) {
    observer.unobserve(image)
    if (image.isConnected) waiting.get(image)?.()
    waiting.delete(image)
  }
  // Keep results instant. One timer lets the whole visible set join the same
  // cover batch once typing stops, even across multiple observer callbacks.
  function typing() {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      for (const image of pending) start(image)
      pending.clear()
    }, 110)
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !target.isConnected) pending.delete(target)
        else if (timer) pending.add(target)
        else start(target)
      }
    },
    { rootMargin: '48px' },
  )

  const used = new Set()
  function card(game, batch) {
    used.add(game)
    if (cards.has(game)) return cards.get(game).node
    const node = $('#card').content.firstElementChild.cloneNode(true)
    node.querySelector('a').href = gameLink(game)
    node.querySelector('strong').textContent = game.title
    const creator = node.querySelector('.creator')
    creator.textContent = '@' + game.creator
    creator.onclick = () => onCreator(game)
    node.querySelector('.category').textContent = game.genre
    node.append(bookmark(game, onSave))
    const image = node.querySelector('img')
    const controller = new AbortController()
    const images = new Set()
    let request
    function observe(target) {
      images.add(target)
      waiting.set(target, async () => {
        // A featured selector and its card may need the same verified cover.
        request ??= artwork(target, game.id, game.cover, controller.signal, batch).then((ok) =>
          ok ? target.src : '',
        )
        const source = await request
        if (source && target.src !== source) target.src = source
        if (!source) target.classList.add('missing')
      })
      observer.observe(target)
    }
    cards.set(game, { node, images, controller, observe })
    observe(image)
    return node
  }
  function thumbnail(game, batch) {
    card(game, batch)
    const image = new Image(160, 144)
    image.alt = ''
    cards.get(game).observe(image)
    return image
  }
  function prune() {
    for (const [game, card] of cards) {
      for (const image of card.images) {
        if (!used.has(game) || (!image.isConnected && !card.node.contains(image))) {
          pending.delete(image)
          observer.unobserve(image)
          if (!card.node.contains(image)) card.images.delete(image)
        }
      }
      if (used.has(game)) continue
      card.controller.abort()
      card.node.remove()
      cards.delete(game)
    }
    used.clear()
  }
  return { card, thumbnail, prune, typing }
}
