#include "console.h"

static const uint8_t targets[] = {48, 112, 32, 96, 64};
static uint8_t x, score, right, beat;
static void target(void) {
  const uint8_t pos = targets[score];
  draw(1, TARGET, 3, pos - 8, 72);
  draw(2, TARGET, 3, pos, 72);
  progress(score, 5);
}
static void restart(void) {
  x = 8;
  right = 1;
  score = beat = 0;
  state = READY;
  band(17, 0);
  message("A START");
  draw(0, CURSOR, 2, x, 72);
  target();
}
void main(void) {
  uint8_t i;
  boot("SIGNAL LOST", 14);
  for (i = 1; i < 19; i++)
    tile(i, 9, LINE, 7);
  for (i = 10; i < 14; i++)
    tile(9, i, RADIO, 7);
  tile(9, 8, DISH, 7);
  tile(9, 7, STAR, 1);
  for (i = 0; i < 20; i++) {
    tile(i, 14, PINE, 5);
    tile(i, 15, PEAK, 5);
  }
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
      if (pressed & ACTION) {
        state = PLAY;
        message("A LOCK");
      }
      continue;
    }
    if (pressed & ACTION) {
      if (x + 4 < targets[score] - 8 || x + 4 > targets[score] + 8) {
        finish(0, "SIGNAL LOST");
        continue;
      }
      tile(5 + score * 2, 17, STAR, 0);
      note(1760 + score * 42);
      if (++score == 5) {
        progress(5, 5);
        finish(1, "CONNECTED!");
        continue;
      }
      target();
    }
    if (x >= 144)
      right = 0;
    if (x <= 8)
      right = 1;
    const uint8_t speed = 1 + ((beat++ & 3) < score);
    if (right)
      x += speed;
    else
      x -= speed;
    draw(0, CURSOR, 2, x, 72);
  }
}
