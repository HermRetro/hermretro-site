#include "console.h"

static const uint8_t drops[] = {72, 35, 107, 54, 120, 16, 88, 42, 116};
static uint8_t x, y, score, index, lives, beat;
static void restart(void) {
  x = 72;
  y = 16;
  score = index = beat = 0;
  lives = 3;
  state = READY;
  pair(0, SHIP_L, 1, x, 112);
  pair(2, LETTER_L, 2, drops[0], y);
  band(17, 0);
  text(5, 17, "LIVES 3");
  progress(0, 6);
  message("A START");
}
void main(void) {
  uint8_t i;
  boot("DEAD LETTER", 9);
  tile(2, 5, BEACON, 6);
  for (i = 3; i < 10; i++)
    tile(i, 5, BEAM, 6);
  for (i = 6; i < 9; i++)
    tile(2, i, TOWER, 6);
  restart();
  DISPLAY_ON;
  for (;;) {
    frame();
    if ((pressed & J_B) || (state >= LOST && (pressed & ACTION))) {
      restart();
      continue;
    }
    if (state >= LOST)
      continue;
    if (state == READY) {
      if (!(pressed & (J_LEFT | J_RIGHT | ACTION)))
        continue;
      state = PLAY;
      message("CATCH THE MAIL");
    }
    if ((held & J_LEFT) && x >= 2)
      x -= 2;
    if ((held & J_RIGHT) && x < 144)
      x += 2;
    if ((++beat & 3) < 2 + score / 2)
      y++;
    pair(0, SHIP_L, 1, x, 112 + ((beat >> 4) & 1));
    pair(2, LETTER_L, 2, drops[index], y);
    if (y >= 108 && y < 119 && x + 12 >= drops[index] &&
        x <= drops[index] + 12) {
      score++;
      progress(score, 6);
      note(1700 + score * 36);
      if (score == 6) {
        finish(1, "MAIL SAVED!");
        continue;
      }
    } else if (y >= 122) {
      note(1150);
      set_bkg_tile_xy(11, 17, '0' + (--lives));
      if (!lives) {
        finish(0, "LOST AT SEA");
        continue;
      }
    } else
      continue;
    y = 16;
    index++;
  }
}
