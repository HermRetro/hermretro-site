import { plan } from './plan.js'
// Map the two hand-drawn routes to the viewport without stretching their pixels.
export function measure(width: number, height: number, dpr: number) {
  const phone = (width < 595 && width / height < 1.3) || width / height < 0.95
  const W = phone ? 390 : 1280,
    H = plan(phone).height
  const unit = phone ? 2 : 2.5,
    S = phone ? 1.48 : 2.45
  const zoom = phone
    ? Math.min(width / W, Math.max(0.66, height / 660))
    : Math.min(width / W, Math.max(width / 2840, height / 800))
  const sceneHeight = height / zoom
  const rise = phone ? 2 * Math.round((Math.min(1030, Math.max(655, sceneHeight)) - 740) / 2) : 0
  const pad = Math.max(0, Math.ceil((width / zoom - W) / 2 / unit))
  const pixelScale = Math.max(1, Math.round((phone ? 0.77 : 1.16) * zoom * dpr))
  const heroSize = (76 * pixelScale) / (dpr * zoom)
  const finish = Math.max(1, H + rise - sceneHeight)
  return {
    W,
    H,
    S,
    phone,
    unit,
    zoom,
    sceneHeight,
    rise,
    pad,
    pixelScale,
    heroSize,
    finish,
    stageWidth: width,
    dpr,
  }
}
