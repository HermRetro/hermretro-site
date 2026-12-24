import { paint } from './painter.js'

// The page never has to stop for a world that is painted here.
onmessage = async ({ data: { shape, world, sheet } }) => {
  try {
    const { image, ...rest } = await paint(shape, world, sheet)
    const bitmap = image.transferToImageBitmap()
    postMessage({ ...rest, image: bitmap }, { transfer: [bitmap] })
  } catch {
    postMessage(null)
  }
}
