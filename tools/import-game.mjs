import { fileURLToPath } from 'node:url'
import { installGame } from './game-export.mjs'

const source = process.argv[2] ?? '../hermatic-world-404/dist'
const revision = installGame(source, fileURLToPath(new URL('../', import.meta.url)))
console.log('Installed World 4-04 at ' + revision)
