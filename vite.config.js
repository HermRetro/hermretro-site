import { pagesHeaders } from './tools/headers.mjs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Vite's MPA fallback has already resolved known HTML files and static assets.
// Mirror the static host's missing-page response for local browser navigation.
function missingPage(server) {
  return () =>
    server.middlewares.use(async (req, res, next) => {
      if (
        !req.headers.accept?.includes('text/html') ||
        !['GET', 'HEAD'].includes(req.method) ||
        ['/index.html', '/discover/index.html', '/404.html'].includes(req.url.split('?')[0])
      )
        return next()
      try {
        const { root, publicDir, build } = server.config
        const directory = server.transformIndexHtml ? publicDir : resolve(root, build.outDir)
        const page = await readFile(resolve(directory, '404.html'))
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(page)
      } catch (error) {
        next(error)
      }
    })
}
export default defineConfig({
  appType: 'mpa',
  build: { rolldownOptions: { input: ['index.html', 'discover/index.html'] } },
  plugins: [
    pagesHeaders(),
    { name: 'missing-page', configureServer: missingPage, configurePreviewServer: missingPage },
  ],
})
