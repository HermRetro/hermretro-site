import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [revision, checkout = '../hermatic-engine'] = process.argv.slice(2)
if (!/^[a-f0-9]{40}$/.test(revision ?? '')) {
  throw Error('Usage: npm run pin-engine -- <full commit ID> [engine checkout]')
}

const root = fileURLToPath(new URL('../', import.meta.url))
const git = (...args) => execFileSync('git', ['-C', resolve(checkout), ...args], { cwd: root })
const name = '@hermretro/hermatic-engine'
const manifest = JSON.parse(git('show', revision + ':package.json'))
if (manifest.name !== name || git('cat-file', '-t', revision).toString().trim() !== 'commit') {
  throw Error('Expected a Hermatic Engine commit')
}

// Include only the runtime sources and the matching HTML shell. Git embeds the
// commit ID in the archive. npm records the integrity digest in the lockfile.
const archive = git(
  'archive',
  '--format=tar.gz',
  '--prefix=package/',
  revision,
  '--',
  'package.json',
  '404.html',
  'engine',
  'games/world-404',
)
const shell = git('show', revision + ':404.html')
  .toString()
  .replace('/games/world-404/world.css', '/src/world-404.css')
  .replace('/games/world-404/main.js', '/src/world-404.js')
if (!shell.includes('/src/world-404.css') || !shell.includes('/src/world-404.js')) {
  throw Error('The engine entry points changed. Check the website integration.')
}
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json')))
const previous = pkg.dependencies?.[name]
const file = 'vendor/hermatic-engine-' + revision + '.tgz'
mkdirSync(resolve(root, 'vendor'), { recursive: true })
writeFileSync(resolve(root, file), archive)
execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', 'file:' + file], {
  cwd: root,
  stdio: 'inherit',
})
writeFileSync(resolve(root, '404.html'), shell)
if (previous !== 'file:' + file && /^file:vendor\/hermatic-engine-[a-f0-9]{40}\.tgz$/.test(previous)) {
  unlinkSync(resolve(root, previous.slice(5)))
}
