import * as drive from './drive/paint.js'
import * as sky from './sky/paint.js'
import * as cup from './cup/paint.js'
import * as walk from './walk/paint.js'

const painters = { drive, sky, cup, walk }
const loading = {}
const load = (world) =>
  (loading[world] ??= painters[world].load().catch((error) => {
    delete loading[world]
    throw error
  }))
/** Paint one sheet of a world. */
export async function paint(shape, world, sheet) {
  await load(world)
  return painters[world].paint(shape, ...sheet.split(' '))
}
