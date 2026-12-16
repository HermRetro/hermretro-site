import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

export const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

export function latest(repo) {
  const list = execFileSync('gh', [
    'release',
    'list',
    '-R',
    repo,
    '--exclude-drafts',
    '--exclude-pre-releases',
    '--limit',
    '1',
    '--json',
    'tagName',
  ])
  if (!JSON.parse(list).length) return null
  const api = (path) => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + path]))
  const release = api('releases/latest')
  const version = release.tag_name
  if (release.draft || release.prerelease || !stable.test(version))
    throw Error('Expected a stable release of ' + repo)
  const revision = execFileSync('gh', ['api', 'repos/' + repo + '/commits/' + version, '--jq', '.sha'], {
    encoding: 'utf8',
  }).trim()
  if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Missing release commit')
  return { repo, version, revision, assets: release.assets }
}

export function asset(release, name, maxBytes, download = downloadAsset) {
  const file = release.assets.find((item) => item.name === name)
  if (
    file?.state !== 'uploaded' ||
    file.size < 1 ||
    file.size > maxBytes ||
    !/^sha256:[a-f0-9]{64}$/.test(file.digest)
  )
    throw Error('Missing or invalid release asset ' + name)
  const bytes = download(release.repo, file.id, maxBytes)
  if (bytes.length !== file.size || 'sha256:' + digest(bytes) !== file.digest)
    throw Error('Checksum mismatch for ' + name)
  return bytes
}

function downloadAsset(repo, id, maxBuffer) {
  return execFileSync(
    'gh',
    ['api', '-H', 'Accept: application/octet-stream', 'repos/' + repo + '/releases/assets/' + id],
    { maxBuffer },
  )
}

export function preparePin(message, paths) {
  // The caller checks for a clean, current main before importing the dependency.
  const run = (command, ...args) => execFileSync(command, args, { stdio: 'inherit' })
  run('npm', 'test')
  run('git', 'add', '-A', '--', ...paths)
  run('git', 'commit', '-m', message, '--', ...paths)
  run('git', 'push', 'origin', 'HEAD:refs/heads/main')
  console.log('Pushed release candidate only. Run npm run release -- --publish after checks pass.')
}
