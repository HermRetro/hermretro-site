import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import { build } from 'vite'
import { ENABLE_404_GAME, siteConfig } from '../vite.config.js'

// Exercise both settings without overwriting the release candidate in dist.
export async function variant({ mode = 'production', comingSoon, game }) {
  const outDir = mkdtempSync(join(tmpdir(), 'hermretro-site-'))
  const config = siteConfig({ mode, comingSoon, game })
  config.build.outDir = outDir
  await build({ ...config, configFile: false, mode, logLevel: 'error' })
  after(() => {
    assert.ok(readdirSync(outDir).includes('index.html'))
    rmSync(outDir, { recursive: true })
  })
  return outDir
}

// Use the real release candidate for the selected 404 and change only that switch for the other.
export async function missingPages() {
  const other = await variant({ game: !ENABLE_404_GAME })
  return ENABLE_404_GAME ? { game: 'dist', postcard: other } : { game: other, postcard: 'dist' }
}
