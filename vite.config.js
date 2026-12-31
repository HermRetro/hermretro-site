import { pagesHeaders } from './tools/headers.mjs'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export const COMING_SOON = true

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

// Vite's MPA fallback has already resolved known HTML files and static assets.
// Mirror the static host's missing-page response for local browser navigation.
function missingPage(server) {
  const { root, publicDir, build, mode } = server.config
  const directory = server.transformIndexHtml ? publicDir : resolve(root, build.outDir)
  // Dev can see the source HTML even when it isn't a build input. Preview follows the build.
  const discover = server.transformIndexHtml
    ? mode === 'discover'
    : existsSync(resolve(directory, 'discover/index.html'))
  return () =>
    server.middlewares.use(async (req, res, next) => {
      const path = req.url.split('?')[0]
      if (
        !['GET', 'HEAD'].includes(req.method) ||
        (!req.headers.accept?.includes('text/html') && !path.endsWith('.html')) ||
        ['/index.html', '/404.html'].includes(path) ||
        (discover && path === '/discover/index.html')
      )
        return next()
      try {
        const page = await readFile(resolve(directory, '404.html'))
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(page)
      } catch (error) {
        next(error)
      }
    })
}

export function siteConfig({ mode, comingSoon = COMING_SOON }) {
  const discover = mode === 'discover'
  const input = discover ? ['index.html', 'discover/index.html'] : ['index.html']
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
    build: { rolldownOptions: { input } },
    plugins: [
      availability(comingSoon, discover),
      pagesHeaders(),
      { name: 'missing-page', configureServer: missingPage, configurePreviewServer: missingPage },
    ],
  }
}

export default defineConfig(siteConfig)
