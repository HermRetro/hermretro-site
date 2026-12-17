import { pagesHeaders } from './tools/headers.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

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

function discoverPage(enabled) {
  const link = enabled ? '<a href="/discover/">Discover</a>' : ''
  const sitemap = readFileSync(new URL('./public/sitemap.xml', import.meta.url), 'utf8').replace(
    '</urlset>',
    '  <url><loc>https://hermretro.com/discover/</loc></url>\n</urlset>',
  )
  return {
    name: 'discover-page',
    transformIndexHtml(html) {
      return html.replace('<!-- discover-link -->', link)
    },
    generateBundle() {
      if (enabled) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
    configureServer(server) {
      if (enabled)
        server.middlewares.use('/sitemap.xml', (req, res) => {
          res.setHeader('Content-Type', 'application/xml')
          res.end(sitemap)
        })
    },
  }
}

export default defineConfig(({ mode }) => {
  const discover = mode === 'discover'
  const input = discover ? ['index.html', 'discover/index.html'] : ['index.html']
  return {
    appType: 'mpa',
    build: { rolldownOptions: { input } },
    plugins: [
      discoverPage(discover),
      pagesHeaders(),
      { name: 'missing-page', configureServer: missingPage, configurePreviewServer: missingPage },
    ],
  }
})
