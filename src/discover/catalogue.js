const origin = 'https://discover.hermretro.com'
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
  return asset?.path === path && typeof asset.sha256 === 'string' && /^[a-f0-9]{64}$/.test(asset.sha256)
}

function validGame(game) {
  if (!game || typeof game.id !== 'string' || !/^[1-9]\d{0,19}$/.test(game.id)) return false
  const { repository, title, description, version, commit, genre, rom, cover, screenshots, changelog } =
    game
  return (
    typeof repository === 'string' &&
    /^[a-z0-9]([a-z0-9-]{0,37}[a-z0-9])?\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(repository) &&
    typeof title === 'string' &&
    title.trim() &&
    [...title].length <= 64 &&
    typeof description === 'string' &&
    description.trim() &&
    [...description].length <= 500 &&
    typeof changelog === 'string' &&
    [...changelog].length <= 1000 &&
    typeof version === 'string' &&
    /^\d+\.\d+\.\d+$/.test(version) &&
    typeof commit === 'string' &&
    /^[a-f0-9]{40}$/.test(commit) &&
    genres.includes(genre) &&
    (validAsset(rom, 'build/game.gb') || validAsset(rom, 'build/game.gbc')) &&
    validAsset(cover, 'cover.png') &&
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
  const query = id !== null ? '?game=' + id : since ? '?since=' + since : ''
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
  const games = data.games.filter(validGame)
  if (data.games.length && !games.length) throw Error('Invalid catalogue')
  return {
    revision,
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

export async function artwork(image, id, asset, signal) {
  try {
    const key = prefix + id + ':' + asset.sha256
    const cached = await recalled(key, asset.sha256)
    const bytes = cached ?? (await verified(id, asset, 512 * 1024, signal))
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
