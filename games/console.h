#include "art.h"
#include <gb/cgb.h>
#include <gb/gb.h>
#include <stdint.h>

#define INK RGB(3, 3, 7)
#define GOLD RGB(31, 25, 11)
#define PAPER RGB(31, 30, 25)
#define MINT RGB(17, 28, 11)
#define ACTION (J_A | J_START)

static const palette_color_t colors[] = {
    INK,
    PAPER,
    GOLD,
    MINT, // HUD
    RGB(4, 4, 11),
    RGB(8, 8, 16),
    RGB(15, 14, 22),
    PAPER, // Sky
    RGB(13, 9, 19),
    RGB(27, 14, 18),
    RGB(29, 18, 15),
    GOLD, // Sunset
    RGB(5, 10, 16),
    RGB(8, 14, 20),
    RGB(14, 20, 24),
    PAPER, // Sea
    RGB(5, 10, 16),
    RGB(3, 6, 8),
    RGB(7, 18, 9),
    MINT, // Pond
    RGB(10, 9, 19),
    RGB(13, 12, 22),
    RGB(6, 6, 14),
    INK, // Trees
    RGB(13, 9, 19),
    INK,
    RGB(29, 11, 8),
    PAPER, // Lighthouse
    RGB(7, 8, 14),
    RGB(9, 15, 16),
    RGB(11, 25, 19),
    GOLD, // Signal
};
static const palette_color_t sprites[] = {
    0, INK, MINT, PAPER, 0, INK, RGB(29, 12, 9), PAPER,
    0, INK, GOLD, PAPER, 0, INK, RGB(5, 24, 15), GOLD};
static uint8_t previous, held, pressed, state;
enum { READY, PLAY, LOST, WON };

static void note(uint16_t period) {
  NR21_REG = 0x80;
  NR22_REG = 0x82;
  NR23_REG = (uint8_t)period;
  NR24_REG = 0x80 | (period >> 8);
}
static void tile(uint8_t x, uint8_t y, uint8_t id, uint8_t palette) {
  VBK_REG = 1;
  set_bkg_tile_xy(x, y, palette);
  VBK_REG = 0;
  set_bkg_tile_xy(x, y, id);
}
static void band(uint8_t y, uint8_t palette) {
  VBK_REG = 1;
  fill_bkg_rect(0, y, 20, 1, palette);
  VBK_REG = 0;
  fill_bkg_rect(0, y, 20, 1, 0);
}
static void text(uint8_t x, uint8_t y, const char *s) {
  while (*s && x < 20)
    set_bkg_tile_xy(x++, y, *s++);
}
static void message(const char *s) {
  uint8_t len = 0;
  while (s[len])
    ++len;
  band(16, 0);
  text((20 - len) / 2, 16, s);
}
static void progress(uint8_t value, uint8_t goal) {
  set_bkg_tile_xy(16, 0, '0' + value);
  set_bkg_tile_xy(17, 0, '/');
  set_bkg_tile_xy(18, 0, '0' + goal);
}
static void draw(uint8_t id, uint8_t frame, uint8_t pal, uint8_t x, uint8_t y) {
  set_sprite_tile(id, frame);
  set_sprite_prop(id, pal);
  move_sprite(id, x + 8, y + 16);
}
static void pair(uint8_t id, uint8_t frame, uint8_t pal, uint8_t x, uint8_t y) {
  draw(id, frame, pal, x, y);
  draw(id + 1, frame + 1, pal, x + 8, y);
}
static void boot(const char *title, uint8_t horizon) {
  uint8_t x, y;
  DISPLAY_OFF;
  NR52_REG = 0x80;
  NR50_REG = 0x77;
  NR51_REG = 0x22;
  set_bkg_palette(0, 8, colors);
  set_sprite_palette(0, 4, sprites);
  set_bkg_data(0, sizeof(background) / 16, background);
  set_sprite_data(0, sizeof(objects) / 16, objects);
  SPRITES_8x8;
  for (y = 0; y < 18; y++) {
    band(y, 0);
    if (y == 0 || y >= 16)
      continue;
    for (x = 0; x < 20; x++) {
      if (y >= horizon)
        tile(x, y, (x * 5 + y * 7) % 9 < 2 ? WAVE : 0, 3);
      else if (y == horizon - 1)
        tile(x, y, (x * x + 3 * x) % 7 < 2 ? PEAK : PINE, 5);
      else if (y >= horizon - 3)
        tile(x, y, y == horizon - 3 ? GLOW : WISP, 2);
      else
        tile(x, y, (x * 7 + y * 13) % 11 == 1 ? STAR : 0, 1);
    }
  }
  tile(14, horizon - 3, SUN_L, 2);
  tile(15, horizon - 3, SUN_R, 2);
  tile(14, horizon - 2, SUN_R, 2 | S_FLIPY | S_FLIPX);
  tile(15, horizon - 2, SUN_L, 2 | S_FLIPY | S_FLIPX);
  text(1, 0, title);
  SHOW_BKG;
  SHOW_SPRITES;
}
static void frame(void) {
  vsync();
  held = joypad();
  pressed = held & ~previous;
  previous = held;
}
static void finish(uint8_t win, const char *label) {
  state = win ? WON : LOST;
  message(label);
  band(17, 0);
  text(6, 17, "A RETRY");
  note(win ? 1948 : 1046);
}
