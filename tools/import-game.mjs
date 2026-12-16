import { gamePin } from './game-release.mjs'

if (process.argv.length !== 2)
  throw Error('npm run import-game takes the latest stable release, without arguments')
gamePin(true, false)
