function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
// Derive the one-pixel outline from the source grid. Safari can reject
// getImageData on a newly drawn canvas during startup.
function sprite(rows, map, outline = '') {
  const c = canvas(rows[0].length, rows.length)
  const ctx = c.getContext('2d')
  const color = (x, y) => {
    const key = rows[y]?.[x]
    return key && key !== '.' && map[key]
  }
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      let fill = color(x, y)
      if (!fill && outline && (color(x - 1, y) || color(x + 1, y) || color(x, y - 1) || color(x, y + 1)))
        fill = outline
      if (!fill) continue
      ctx.fillStyle = fill
      ctx.fillRect(x, y, 1, 1)
    }
  }
  return c
}

function pixels(ctx, unit = 1) {
  const snap = (length) => Math.round(length / unit)
  return (color, x, y, w = unit, h = unit) => {
    ctx.fillStyle = color
    ctx.fillRect(snap(x), snap(y), snap(w), snap(h))
  }
}
export { canvas, sprite, pixels }
