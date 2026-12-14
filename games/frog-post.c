#include "console.h"
#include "palette.h"

// Each route climbs one row of lily pads at a time.
static const uint8_t pads[3][7] = {
    {2, 8, 5, 12, 16}, {15, 9, 13, 6, 10, 3}, {2, 7, 13, 9, 3, 8, 16}};
static const uint8_t arc[] = {0,  3,  6,  8,  10, 12, 13, 14, 14,
                              14, 13, 12, 10, 8,  6,  3,  0};
static uint8_t level, step, jump, wrong, wait;
static uint16_t clock;
static uint8_t row(uint8_t i) { return 14 - i - (i * 2) / (4 + level); }
// The three looks from the HermRetro style review. Select cycles them in-game.
static const palette_color_t pond[3][16] = {
    {RGB(17, 24, 30), RGB(18, 28, 30), PAPER, PAPER, RGB(21, 28, 31),
     RGB(24, 30, 31), PAPER, GOLD, RGB(8, 18, 24), RGB(11, 22, 27),
     RGB(19, 27, 30), PAPER, RGB(8, 18, 24), RGB(3, 9, 9), RGB(8, 19, 7), MINT},
    {RGB(13, 9, 19), RGB(18, 11, 19), RGB(26, 14, 18), PAPER, RGB(24, 13, 16),
     RGB(31, 19, 13), RGB(31, 22, 13), RGB(31, 28, 19), RGB(17, 9, 14),
     RGB(21, 11, 13), RGB(31, 19, 14), GOLD, RGB(17, 9, 14), RGB(3, 7, 7),
     RGB(9, 17, 8), MINT},
    {RGB(2, 3, 9), RGB(5, 6, 13), RGB(11, 13, 23), PAPER, RGB(6, 7, 16),
     RGB(9, 10, 20), RGB(14, 16, 22), PAPER, RGB(2, 4, 10), RGB(4, 7, 14),
     RGB(7, 13, 20), PAPER, RGB(2, 4, 10), RGB(2, 7, 8), RGB(4, 17, 13),
     RGB(12, 29, 22)}};
static uint8_t style = FIRST_PALETTE;
static void stage(void) {
  uint8_t i;
  DISPLAY_OFF;
  for (i = 6; i <= 15; i++)
    band(i, 3);
  set_bkg_palette(1, 4, pond[style]);
  for (i = 6; i <= 15; i++) {
    for (uint8_t j = 0; j < 20; j++)
      if ((j * 13 + i * 7) % 8 == 0)
        tile(j, i, WAVE, 3);
    if (i % 2)
      tile(i % 4 == 1 ? 0 : 19, i, REEDS, 4);
  }
  for (i = 0; i <= 4 + level; i++) {
    uint8_t x = pads[level][i], y = row(i);
    tile(x, y, PAD_L, 4);
    tile(x + 1, y, PAD_R, 4);
  }
  pair(0, FROG_L, 0, 8 * pads[level][0], 106);
  pair(2, LETTER_L, 2, 8 * pads[level][4 + level], 54);
  step = jump = wait = 0;
  clock = 0;
  progress(level + 1, 3);
  band(17, 0);
  message("LEFT / RIGHT");
  DISPLAY_ON;
}
static void hop(void) {
  uint8_t from = pads[level][step] * 8, to = pads[level][step + 1] * 8;
  uint8_t y = 8 * row(step) - 6;
  int16_t dx = (int16_t)to - from;
  if (wrong)
    dx = dx > 0 ? -16 : 16;
  pair(0, HOP_L, 0, from + dx * jump / 16,
       y - arc[jump] - ((row(step) - row(step + 1)) * jump) / 2);
  if (++jump <= 16)
    return;
  jump = 0;
  if (wrong) {
    finish(0, "SPLASH!");
    return;
  }
  step++;
  pair(0, FROG_L, 0, to, 8 * row(step) - 6);
  note(1700 + step * 38);
  if (step == 4 + level) {
    hide_sprite(2);
    hide_sprite(3);
    if (level == 2)
      finish(1, "ALL DELIVERED!");
    else {
      message("DELIVERED!");
      wait = 45;
    }
  }
}
void main(void) {
  boot("FROG POST", 6);
  stage();
  for (;;) {
    frame();
    if (pressed & J_SELECT) {
      style = (style + 1) % 3;
      set_bkg_palette(1, 4, pond[style]);
    }
    if ((pressed & J_B) || (state >= LOST && (pressed & ACTION))) {
      level = 0;
      state = READY;
      stage();
      continue;
    }
    if (state >= LOST)
      continue;
    if (wait) {
      if (!--wait) {
        level++;
        state = READY;
        stage();
      }
      continue;
    }
    if (jump) {
      hop();
      continue;
    }
    if (pressed & (J_LEFT | J_RIGHT)) {
      state = PLAY;
      uint8_t left = pads[level][step + 1] < pads[level][step];
      wrong = (pressed & J_LEFT) ? !left : left;
      jump = 1;
      note(1750);
    }
    if (state == PLAY) {
      clock++;
      if (clock % 30 == 1)
        tile(19 - clock / 30, 17, BLOCK, 7);
      if (clock >= 600)
        finish(0, "TOO LATE!");
    }
  }
}
