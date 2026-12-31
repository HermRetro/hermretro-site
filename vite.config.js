import { pagesHeaders } from './tools/headers.mjs'
import { cpSync, existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export const COMING_SOON = true
export const ENABLE_404_GAME = false

// Omit unavailable links and instructions even when the browser runs no scripts.
function availability(comingSoon, discover) {
  const show = { released: !comingSoon, 'coming-soon': comingSoon, discover: discover && !comingSoon }
  return {
    name: 'site-availability',
    transformIndexHtml(html) {
      return html.replace(/<!-- if ([\w-]+) -->(.*?)<!-- endif -->/gs, (_, name, content) =>
        show[name] ? content : '',
      )
    },
  }
}

// Keep the verified export together in public/. Only one 404 ships in a build.
function missingPage(game) {
  let root, publicDir, output
  function serve(server) {
    const dev = !!server.transformIndexHtml
    const discover = dev
      ? server.config.mode === 'discover'
      : existsSync(resolve(output, 'discover/index.html'))

    const directory = dev ? (game ? publicDir : root) : output
    const file = resolve(directory, '404.html')
    async function send(res, status) {
      const html = await readFile(file, 'utf8')
      const body = dev && !game ? await server.transformIndexHtml('/404.html', html) : html
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(body)
    }

    // Vite serves public files before it considers the site's own HTML.
    if (dev)
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0]
        if (path === '/404' || path === '/404.html') return send(res, 200).catch(next)
        if (!game && path.startsWith('/assets/world-404/')) return res.writeHead(404).end()
        next()
      })

    // After Vite has resolved known HTML and assets, mirror the static host.
    return () =>
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0]
        if (
          !['GET', 'HEAD'].includes(req.method) ||
          (!req.headers.accept?.includes('text/html') && !path.endsWith('.html')) ||
          ['/index.html', '/404.html'].includes(path) ||
          (discover && path === '/discover/index.html')
        )
          return next()
        send(res, 404).catch(next)
      })
  }

  return {
    name: 'missing-page',
    configResolved(config) {
      root = config.root
      publicDir = config.publicDir
      output = resolve(root, config.build.outDir)
    },
    generateBundle(options, bundle, write) {
      if (game || !write) return
      const excluded = [resolve(publicDir, '404.html'), resolve(publicDir, 'assets/world-404')]
      cpSync(publicDir, output, { recursive: true, filter: (file) => !excluded.includes(file) })
    },
    configureServer: serve,
    configurePreviewServer: serve,
  }
}

export function siteConfig({ mode, comingSoon = COMING_SOON, game = ENABLE_404_GAME }) {
  const discover = mode === 'discover'
  const input = discover ? ['index.html', 'discover/index.html'] : ['index.html']
  if (!game) input.push('404.html')
  const image = comingSoon ? 'hermretro-coming-soon.png' : 'hermretro.png'
  const alt =
    'Nous Girl and three gold coins above a lake at sunset. HermRetro – Make your own Game Boy game.'
  return {
    appType: 'mpa',
    define: {
      'import.meta.env.COMING_SOON': JSON.stringify(comingSoon),
      'import.meta.env.SHARE_IMAGE': JSON.stringify(image),
      'import.meta.env.SHARE_ALT': JSON.stringify(comingSoon ? alt + ' Coming Soon.' : alt),
    },
    build: { copyPublicDir: game, rolldownOptions: { input } },
    plugins: [availability(comingSoon, discover), missingPage(game), pagesHeaders()],
  }
}

export default defineConfig(siteConfig)
