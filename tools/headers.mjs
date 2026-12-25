import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Cloudflare Pages reads this many header rules. The first is for every path.
const limit = 100

// The exported 404 has a small inline fallback stylesheet. Trust its exact bytes
// so reimporting the game never requires a blanket inline exception.
export function releaseHeaders(dist) {
  const game = readFileSync(join(dist, '404.html'), 'utf8')
  const styles = [...game.matchAll(/<style>(.*?)<\/style>/gs)].map(
    ([, css]) => "'sha256-" + createHash('sha256').update(css).digest('base64') + "'",
  )
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    ["style-src 'self'", ...styles].join(' '),
    existsSync(join(dist, 'discover/index.html'))
      ? "connect-src 'self' https://discover.hermretro.com"
      : "connect-src 'self'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
  ]
  const common = {
    'Content-Security-Policy': policy.join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cache-Control': 'no-cache',
  }
  // Enumerate fingerprinted files. A missing URL under /assets/ can also
  // serve the 404 game and should never receive a year-long cache lifetime.
  // Should there be more files than rules, the smallest revalidate on each visit.
  const assets = readdirSync(join(dist, 'assets'), { recursive: true })
    .filter((name) => /-[\w-]{8}\.[\w]+$/.test(name))
    .map((name) => ({ url: '/assets/' + name, size: statSync(join(dist, 'assets', name)).size }))
    .sort((a, b) => b.size - a.size)
    .slice(0, limit - 1)
    .map(({ url }) => url)
    .sort()
  const immutable = 'public, max-age=31536000, immutable'
  const lines = ['/*', ...Object.entries(common).map(([key, value]) => '  ' + key + ': ' + value)]
  for (const url of assets) lines.push('', url, '  ! Cache-Control', '  Cache-Control: ' + immutable)
  if (lines.some((line) => line.length > 2000))
    throw Error('A Cloudflare Pages header exceeds the host limit')
  return { common, assets, immutable, text: lines.join('\n') + '\n' }
}

export function pagesHeaders() {
  let dist
  return {
    name: 'pages-headers',
    configResolved(config) {
      dist = resolve(config.root, config.build.outDir)
    },
    writeBundle() {
      writeFileSync(join(dist, '_headers'), releaseHeaders(dist).text)
    },
    configurePreviewServer(server) {
      const { common, assets, immutable } = releaseHeaders(dist)
      server.middlewares.use((req, res, next) => {
        for (const [key, value] of Object.entries(common)) res.setHeader(key, value)
        if (assets.includes(req.url.split('?')[0])) res.setHeader('Cache-Control', immutable)
        next()
      })
    },
  }
}
