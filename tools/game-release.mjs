import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { installFiles, verifyContents, verifyGame } from './game-export.mjs'
import { asset, digest, latest, preparePin, stable } from './upstream.mjs'

export function readRelease(release) {
  const manifest = JSON.parse(asset(release, 'manifest.json', 1024 * 1024))
  if (
    manifest.version !== release.version ||
    manifest.revision !== release.revision ||
    !stable.test(manifest.engineVersion) ||
    !/^[a-f0-9]{64}$/.test(manifest.archiveSha256)
  )
    throw Error('Game manifest does not match the stable release')
  return manifest
}

export function unpackGame(manifest, archive) {
  if (digest(archive) !== manifest.archiveSha256) throw Error('Game archive checksum mismatch')
  // Read only allowlisted regular file contents. No archive paths or links are extracted to disk.
  return verifyContents(manifest, (name) =>
    execFileSync('tar', ['-xOzf', '-', name], { input: archive, maxBuffer: 25 * 1024 * 1024 }),
  )
}

export function gamePin(write, commit = true) {
  const release = latest('HermRetro/hermatic-world-404')
  if (!release) {
    const message = 'Waiting for the first stable World 4-04 release'
    if (write) throw Error(message)
    console.log(message)
    return null
  }
  const manifest = readRelease(release)
  const installed = JSON.parse(readFileSync('vendor/world-404.json'))
  const changed = !isDeepStrictEqual(installed, manifest)
  const message = 'Use World 4-04 ' + manifest.version
  console.log(message, manifest.revision, changed ? '(update available)' : '(pinned)')
  if (write && changed) {
    const archive = asset(release, 'world-404-web.tar.gz', 64 * 1024 * 1024)
    installFiles('.', manifest, unpackGame(manifest, archive))
    if (commit)
      preparePin(message, ['public/404.html', 'public/assets/world-404', 'vendor/world-404.json'])
  } else if (write) verifyGame('public', manifest)
  return { changed, manifest }
}
