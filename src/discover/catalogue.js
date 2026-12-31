const origin = 'https://discover.hermretro.com'
export function licenseUrl(game) {
  return origin + '/licenses/' + game.id + '/' + game.commit
}

export const genres = [
  'Action',
  'Adventure',
  'Arcade',
  'Platformer',
  'Puzzle',
  'Racing',
  'RPG',
  'Sports',
  'Strategy',
  'Other',
]

function validAsset(asset, path) {
  return (
    asset?.path === path &&
    Object.keys(asset).length === 2 &&
    typeof asset.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(asset.sha256)
  )
}

function validCard(game) {
  if (!game || typeof game.id !== 'string' || !/^[1-9]\d{0,19}$/.test(game.id)) return false
  const { repository, title, genre, cover } = game
  return (
    typeof repository === 'string' &&
    /^[a-z0-9]([a-z0-9-]{0,37}[a-z0-9])?\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(repository) &&
    typeof title === 'string' &&
    title.trim() &&
    [...title].length <= 64 &&
    !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(title) &&
    genres.includes(genre) &&
    validAsset(cover, 'cover.png')
  )
}

function validGame(game) {
  if (!validCard(game) || Object.keys(game).length !== 11) return false
  const { description, changelog, version, commit, rom, screenshots } = game
  return (
    typeof description === 'string' &&
    description.trim() &&
    [...description].length <= 500 &&
    typeof changelog === 'string' &&
    [...changelog].length <= 1000 &&
    typeof version === 'string' &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) &&
    !/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(description + changelog) &&
    typeof commit === 'string' &&
    /^[a-f0-9]{40}$/.test(commit) &&
    (validAsset(rom, 'build/game.gb') || validAsset(rom, 'build/game.gbc')) &&
    Array.isArray(screenshots) &&
    screenshots.length > 0 &&
    screenshots.length <= 3 &&
    screenshots.every((shot, i) => validAsset(shot, 'discover/0' + (i + 1) + '.png'))
  )
}

async function request(path, options = {}) {
  const response = await fetch(origin + path, {
    ...options,
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
  })
  if (!response.ok) {
    throw Object.assign(Error('Discover unavailable'), {
      status: response.status,
      retryAfter: response.headers.get('Retry-After'),
    })
  }
  return response
}

export async function catalogue(id = null, since = '', page = 0) {
  if (id !== null && !/^[1-9]\d{0,19}$/.test(id)) return { games: [], revision: '' }
  const query =
    id !== null
      ? '?game=' + id
      : (since ? '?since=' + since + '&' : '?') +
        'view=cards&offset=0' +
        (page ? '&page=' + page : '&index=1')
  const first = await readPage(query, since, id === null)
  if (first?.page !== undefined && first.total === undefined) throw Error('Invalid browse page')
  if (!first || first.total === undefined) return first
  const { total, games, revision } = first
  if (id !== null || !revision || !Number.isInteger(total) || total < games.length || total > 20000)
    throw Error('Invalid catalogue size')
  if (first.page !== undefined) {
    const counts = first.genres
    if (
      !page ||
      first.page !== Math.min(page, Math.ceil(total / 20)) ||
      !total ||
      games.length !== Math.min(20, total - (first.page - 1) * 20) ||
      new Set(games.map((game) => game.id)).size !== games.length ||
      !counts ||
      typeof counts !== 'object' ||
      Array.isArray(counts) ||
      !Object.entries(counts).every(
        ([name, n]) => genres.includes(name) && Number.isInteger(n) && n > 0 && n <= total,
      ) ||
      Object.values(counts).reduce((a, b) => a + b, 0) !== total ||
      games.some((game) => !counts[game.genre])
    )
      throw Error('Invalid browse page')
    return first
  }
  // Search, alternate orders, Saved and Explore use a complete local index.
  // Limit fan-out and check every part against the first immutable revision.
  if (games.length !== total && games.length !== 2000) throw Error('Incomplete catalogue')
  for (let start = games.length; start < total; start += 6000) {
    const requests = []
    for (let offset = start; offset < Math.min(start + 6000, total); offset += 2000)
      requests.push(readPage('?view=cards&offset=' + offset + '&revision=' + revision, '', true))
    for (const next of await Promise.all(requests)) {
      if (
        !next ||
        next.page !== undefined ||
        next.revision !== revision ||
        next.total !== total ||
        next.games.length !== Math.min(2000, total - games.length)
      )
        throw Error('Catalogue changed')
      games.push(...next.games)
    }
  }
  if (games.length !== total || new Set(games.map((g) => g.id)).size !== total)
    throw Error('Invalid catalogue')
  return first
}

async function readPage(query, since, cards) {
  const response = await request('/catalogue.json' + query)
  const data = JSON.parse(new TextDecoder().decode(await readBytes(response, 8 * 1024 * 1024)))
  if (data?.format !== 1) throw Error('Invalid catalogue')
  const revision = data.revision ?? ''
  if (typeof revision !== 'string' || (revision && !/^[a-f0-9]{64}$/.test(revision)))
    throw Error('Invalid revision')
  if ('unchanged' in data) {
    if (since && since === revision && data.unchanged === true && !('games' in data)) return null
    throw Error('Invalid refresh')
  }
  if (!Array.isArray(data.games)) throw Error('Invalid catalogue')
  const games = data.games.filter((game) =>
    cards && data.total !== undefined ? validCard(game) : validGame(game),
  )
  if (data.games.length && !games.length) throw Error('Invalid catalogue')
  return {
    revision,
    total: data.total,
    page: data.page,
    genres: data.genres,
    batchArtwork: data.batchArtwork === true,
    batchCovers: data.batchCovers === true,
    games: games.map((game) => ({ ...game, creator: game.repository.split('/')[0] })),
  }
}

export async function report(id, reason, details) {
  await request('/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, reason, details }),
  })
}

async function readBytes(response, limit) {
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw Error('Oversized asset')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

// The path in a listing is metadata. Never follow a creator-supplied URL.
async function verified(id, asset, limit, signal) {
  const response = await request('/assets/' + id + '/' + asset.sha256, {
    signal,
  })
  const bytes = await readBytes(response, limit)
  if (!(await matches(bytes, asset.sha256))) throw Error('Asset mismatch')
  return bytes
}

async function matches(bytes, expected) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
  return hex === expected
}

export async function romBytes(game, signal) {
  const bytes = await verified(game.id, game.rom, 8 * 1024 * 1024, signal)
  if (bytes.length !== 32768 * 2 ** bytes[0x148]) throw Error('Invalid ROM')
  return bytes
}

// Only consult this tab's artwork after a fresh listing supplies the expected hash.
// Keep decoded, verified artwork for the last few result pages in this document.
// The ASCII payload budget is separate from the smaller per-file storage limit.
const prefix = 'discover:art:'
const maxEncoded = 64 * 1024
const recent = new Map()
let recentSize = 0

function touch(key, encoded) {
  recentSize -= recent.get(key)?.length ?? 0
  recent.delete(key)
  recent.set(key, encoded)
  recentSize += encoded.length
  while (recentSize > 1024 * 1024) {
    const oldest = recent.keys().next().value
    recentSize -= recent.get(oldest).length
    recent.delete(oldest)
  }
}

// Session storage can be unavailable, full or modified by other scripts.
async function recalled(key, hash) {
  try {
    const encoded = sessionStorage.getItem(key)
    if (encoded && encoded.length <= maxEncoded) {
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
      if (await matches(bytes, hash)) return bytes
    }
  } catch {
    // Fall through to the normal verified request.
  }
}

function remember(key, encoded) {
  if (encoded.length > maxEncoded) return
  try {
    const keys = Object.keys(sessionStorage).filter((k) => k.startsWith(prefix))
    if (keys.length >= 32) sessionStorage.removeItem(keys[0])
    sessionStorage.setItem(key, encoded)
  } catch {
    // The verified image remains usable without storage.
  }
}

// An advertised gallery can only include assets from that one game. Coalesce
// duplicate hashes within a request without mixing gallery and cover permissions.
const queue = new Map()
function queueCover(id, asset, signal, gallery) {
  return new Promise((resolve, reject) => {
    if (!queue.size) queueMicrotask(flushCovers)
    const game = gallery ? id : ''
    if (!queue.has(game)) queue.set(game, new Map())
    const slots = queue.get(game)
    const key = id + ':' + asset.sha256
    if (!slots.has(key)) slots.set(key, { key, hash: asset.sha256, readers: [] })
    slots.get(key).readers.push({ signal, resolve, reject })
  })
}

function flushCovers() {
  for (const [game, slots] of queue) {
    const items = []
    for (const slot of slots.values()) {
      slot.readers = slot.readers.filter((reader) => {
        if (!reader.signal.aborted) return true
        reader.reject(reader.signal.reason)
        return false
      })
      if (slot.readers.length) items.push(slot)
    }
    const size = game ? 4 : 8
    for (let i = 0; i < items.length; i += size) void readCovers(game, items.slice(i, i + size))
  }
  queue.clear()
}

async function readCovers(game, items) {
  const controller = new AbortController()
  const readers = items.flatMap((item) => item.readers)
  const cancel = () => {
    if (readers.every((reader) => reader.signal.aborted)) controller.abort()
  }
  for (const reader of readers) reader.signal.addEventListener('abort', cancel)
  try {
    const keys = items.map((item) => item.key).join(',')
    const path = '/covers?' + (game ? 'game=' + game + '&' : '') + 'files=' + keys
    const response = await request(path, { signal: controller.signal })
    const data = await readBytes(response, items.length * (4 + 512 * 1024))
    const view = new DataView(data.buffer)
    let pos = 0
    const images = items.map(() => {
      const length = view.getUint32(pos)
      pos += 4
      if (length > 512 * 1024 || pos + length > data.length) throw Error('Invalid cover size')
      const image = data.slice(pos, pos + length)
      pos += length
      return image
    })
    if (pos !== data.length) throw Error('Invalid cover batch')
    await Promise.all(
      items.map(async (item, index) => {
        const image = images[index]
        const valid = image.length && (await matches(image, item.hash))
        for (const reader of item.readers) reader.resolve(valid ? image : null)
      }),
    )
  } catch (error) {
    for (const reader of readers) reader.reject(error)
  } finally {
    for (const reader of readers) reader.signal.removeEventListener('abort', cancel)
  }
}

// One shared wakeup keeps retries batchable. A busy Worker also delays newly
// visible network misses, without blocking hits or unrelated player requests.
const backoffs = new Map()
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let resumeAt = 0
let cooldown

async function waitForServer() {
  while (Date.now() < resumeAt) await wait(resumeAt - Date.now())
  cooldown = undefined
}

function throttle(error, attempt) {
  const value = error.retryAfter
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now()
  const delay = ms > 0 ? Math.min(60_000, ms) : 2000 * (attempt + 1)
  resumeAt = Math.max(resumeAt, Date.now() + delay)
  cooldown ??= waitForServer()
}

function retryDelay(attempt) {
  if (cooldown) return cooldown
  if (!backoffs.has(attempt)) {
    const delay = 2000 * (attempt + 1) * (1 + Math.random() / 5)
    backoffs.set(
      attempt,
      wait(delay).finally(() => backoffs.delete(attempt)),
    )
  }
  return backoffs.get(attempt)
}

function encodeArtwork(bytes) {
  const header = new DataView(bytes.buffer)
  if (
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(4) !== 0x0d0a1a0a ||
    header.getUint32(12) !== 0x49484452 ||
    header.getUint32(16) !== 160 ||
    header.getUint32(20) !== 144
  )
    throw Error('Invalid artwork')
  // Encode in small pieces to stay below each engine's argument limit.
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}

/** @param {boolean | 'gallery'} [batch] */
export async function artwork(image, id, asset, signal, batch = false) {
  const key = prefix + id + ':' + asset.sha256
  for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
    try {
      let encoded = recent.get(key)
      let fetched = false
      if (!encoded) {
        let bytes = await recalled(key, asset.sha256)
        if (!bytes) {
          if (cooldown) await cooldown
          signal.throwIfAborted()
          bytes = batch
            ? await queueCover(id, asset, signal, batch === 'gallery')
            : await verified(id, asset, 512 * 1024, signal)
          if (!bytes) {
            // Only an individual missing or corrupt slot needs a direct retry.
            batch = false
            throw Error('Cover unavailable')
          }
          fetched = true
        }
        encoded = encodeArtwork(bytes)
      }
      signal.throwIfAborted()
      image.src = 'data:image/png;base64,' + encoded
      await image.decode()
      signal.throwIfAborted()
      touch(key, encoded)
      if (fetched) remember(key, encoded)
      image.classList.remove('missing')
      image.alt = ''
      return true
    } catch (error) {
      if (signal.aborted) break
      image.removeAttribute('src')
      image.alt = 'Art unavailable'
      image.classList.add('missing')
      if (error.status === 429 || error.status === 503) throttle(error, attempt)
      else if (error.status >= 400 && error.status < 500 && error.status !== 408) break
      if (attempt === 2) break
      await retryDelay(attempt)
      const box = image.getBoundingClientRect()
      if (
        signal.aborted ||
        document.hidden ||
        !image.isConnected ||
        box.bottom < 0 ||
        box.top > innerHeight + 180
      )
        break
    }
  }
  return false
}
