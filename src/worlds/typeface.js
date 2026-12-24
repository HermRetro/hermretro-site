// The lettering of Apex Sprint GP, one byte a row: space, /, 0-9, A-Z, chequers, ! and the speed stripe.
const rows =
  '00000000000000000404081020404000386c6c6c6c6c38001838181818183c00780c0c3860607c00780c0c380c0c78000c1c3c6c7c0c0c007c6060780c0c7800386060786c6c38007c0c0c1830303000386c6c386c6c3800386c6c3c0c0c3800386c6c7c6c6c6c00786c6c786c6c78003c60606060603c00786c6c6c6c6c78007c60607860607c007c606078606060003c60606c6c6c3c006c6c6c7c6c6c6c003c18181818183c001c0c0c0c0c6c38006c6c7870786c6c006060606060607c00446c7c7c544444004464747c5c4c4400386c6c6c6c6c3800786c6c7860606000386c6c6c7c380c00786c6c7870786c003c6060380c0c78007c7c3030303030006c6c6c6c6c6c38006c6c6c6c6c3810004444547c7c6c44006c6c3810386c6c006c6c6c38101010007c0c183060607c00f0f0f0f00f0f0f0f181818181800180000001f3e7cf80000'
const order = ' /0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#!-'

export function say(ctx, text, x, y, color) {
  ctx.fillStyle = color
  ;[...text].forEach((letter, i) => {
    const at = order.indexOf(letter) * 16
    for (let row = 0; row < 8; row++) {
      const bits = parseInt(rows.slice(at + row * 2, at + row * 2 + 2), 16)
      for (let column = 0; column < 8; column++)
        if (bits & (128 >> column)) ctx.fillRect(x + i * 8 + column, y + row, 1, 1)
    }
  })
}
