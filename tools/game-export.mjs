import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const revision = /^[0-9a-f]{40}$/
const asset = /^assets\/world-404\/[\w-]+\.(js|css|png|ttf|woff2)$/

export function verifyGame(root, manifest) {
  return verifyContents(manifest, (name) => readFileSync(join(root, name)))
}

export function verifyContents(manifest, read) {
  if (
    manifest.format !== 1 ||
    manifest.id !== 'world-404' ||
    manifest.entry !== '404.html' ||
    !revision.test(manifest.revision) ||
    !revision.test(manifest.engineRevision)
  )
    throw Error('Expected a World 4-04 web export from a clean commit')
  const files = new Map()
  for (const [name, digest] of Object.entries(manifest.files)) {
    if (name !== manifest.entry && !asset.test(name)) throw Error('Unexpected game asset ' + name)
    const bytes = read(name)
    if (createHash('sha256').update(bytes).digest('hex') !== digest)
      throw Error('Game checksum mismatch for ' + name)
    files.set(name, bytes)
  }
  const html = files.get(manifest.entry)?.toString()
  if (!html || !html.includes('type="module"') || !html.includes('rel="stylesheet"'))
    throw Error('Missing game entry points')
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (path !== '/' && (!path.startsWith('/') || !files.has(path.slice(1))))
      throw Error('Unbundled game reference ' + path)
  }
  return files
}

export function installGame(source, site) {
  const manifest = JSON.parse(readFileSync(join(source, 'manifest.json')))
  return installFiles(site, manifest, verifyGame(source, manifest))
}

export function installFiles(site, manifest, files) {
  const target = join(site, 'public')
  const pin = join(site, 'vendor/world-404.json')
  // Validate both revisions before writing. Retire only previously tracked game files.
  const previous = existsSync(pin) ? verifyGame(target, JSON.parse(readFileSync(pin))) : new Map()
  mkdirSync(join(target, 'assets/world-404'), { recursive: true })
  mkdirSync(join(site, 'vendor'), { recursive: true })
  for (const [name, bytes] of files)
    if (name !== manifest.entry) writeFileSync(join(target, name), bytes)
  writeFileSync(join(target, manifest.entry), files.get(manifest.entry))
  writeFileSync(pin, JSON.stringify(manifest, null, 2) + '\n')
  for (const name of previous.keys()) if (!files.has(name)) unlinkSync(join(target, name))
  return manifest.revision
}
