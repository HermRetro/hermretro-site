import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import { build } from 'vite'
import { siteConfig } from '../vite.config.js'

// Exercise both settings without overwriting the release candidate in dist.
export async function variant({ mode = 'production', comingSoon }) {
  const outDir = mkdtempSync(join(tmpdir(), 'hermretro-site-'))
  const config = siteConfig({ mode, comingSoon })
  config.build.outDir = outDir
  await build({ ...config, configFile: false, mode, logLevel: 'error' })
  after(() => {
    assert.ok(readdirSync(outDir).includes('index.html'))
    rmSync(outDir, { recursive: true })
  })
  return outDir
}
