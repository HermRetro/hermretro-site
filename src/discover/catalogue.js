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
  if (!response.ok) throw Error('Discover unavailable')
  return response
}

export async function catalogue(id = null, since = '') {
  if (id !== null && !/^[1-9]\d{0,19}$/.test(id)) return { games: [], revision: '' }
  const query =
    id !== null ? '?game=' + id : (since ? '?since=' + since + '&' : '?') + 'view=cards&offset=0'
  const first = await readPage(query, since, id === null)
  if (!first || first.total === undefined) return first
  const { total, games, revision } = first
  if (id !== null || !revision || !Number.isInteger(total) || total < games.length || total > 20000)
    throw Error('Invalid catalogue size')
  while (games.length < total) {
    if (!games.length || games.length % 2000) throw Error('Incomplete catalogue')
    const next = await readPage('?view=cards&offset=' + games.length + '&revision=' + revision, '', true)
    if (!next || next.revision !== revision || next.total !== total || !next.games.length)
      throw Error('Catalogue changed')
    games.push(...next.games)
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
// Session storage can be unavailable, full or modified by other scripts.
const prefix = 'discover:art:'
const maxEncoded = 64 * 1024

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

// Only new Workers advertise this route. Group this frame's visible misses after
// session storage checks. Each slot is a big-endian length and a verified PNG.
let queue = []
function queueCover(id, asset, signal) {
  return new Promise((resolve, reject) => {
    if (!queue.length) queueMicrotask(flushCovers)
    queue.push({ id, asset, signal, resolve, reject })
  })
}

function flushCovers() {
  const items = queue.filter((item) => {
    if (!item.signal.aborted) return true
    item.reject(item.signal.reason)
    return false
  })
  queue = []
  for (let i = 0; i < items.length; i += 8) void readCovers(items.slice(i, i + 8))
}

async function readCovers(items) {
  const controller = new AbortController()
  const cancel = () => {
    if (items.every((item) => item.signal.aborted)) controller.abort()
  }
  for (const item of items) item.signal.addEventListener('abort', cancel)
  try {
    const keys = items.map(({ id, asset }) => id + ':' + asset.sha256)
    const response = await request('/covers?files=' + keys.join(','), { signal: controller.signal })
    const data = await readBytes(response, items.length * (4 + 512 * 1024))
    const view = new DataView(data.buffer)
    let pos = 0
    for (const item of items) {
      const length = view.getUint32(pos)
      pos += 4
      if (length > 512 * 1024 || pos + length > data.length) throw Error('Invalid cover size')
      const image = data.slice(pos, pos + length)
      pos += length
      if (length && (await matches(image, item.asset.sha256))) item.resolve(image)
      else item.reject(Error('Cover unavailable'))
    }
  } catch (error) {
    for (const item of items) item.reject(error)
  } finally {
    for (const item of items) item.signal.removeEventListener('abort', cancel)
  }
}

export async function artwork(image, id, asset, signal, batch = false) {
  for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
    if (attempt) {
      await new Promise((resolve) =>
        setTimeout(() => resolve(true), 2000 * attempt * (1 + Math.random() / 5)),
      )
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
    if (await loadArtwork(image, id, asset, signal, batch && !attempt)) {
      image.classList.remove('missing')
      image.alt = ''
      return true
    }
  }
  return false
}

async function loadArtwork(image, id, asset, signal, batch) {
  try {
    const key = prefix + id + ':' + asset.sha256
    const cached = await recalled(key, asset.sha256)
    const bytes =
      cached ?? (await (batch ? queueCover(id, asset, signal) : verified(id, asset, 512 * 1024, signal)))
    const header = new DataView(bytes.buffer)
    if (
      header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(12) !== 0x49484452 ||
      header.getUint32(16) !== 160 ||
      header.getUint32(20) !== 144
    )
      throw Error('Invalid artwork')
    signal.throwIfAborted()
    // Encode in small pieces to stay below each engine's argument limit.
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    const encoded = btoa(binary)
    image.src = 'data:image/png;base64,' + encoded
    await image.decode()
    if (!cached && !signal.aborted) remember(key, encoded)
    return true
  } catch {
    image.removeAttribute('src')
    image.alt = 'Art unavailable'
    image.classList.add('missing')
    return false
  }
}
