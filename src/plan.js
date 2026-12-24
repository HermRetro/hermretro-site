// Where everything stands on the two hand-drawn pages, in scene units.
const desktop = {
  height: 5810,
  ...{ lakeTop: 578, skyTop: 800, bank: 960, sea: 199 },
  // The game's world. Below `drawn` it is a sketch until it is built.
  ...{ top: 950, drawn: 1430, bottom: 5100 },
  links: { home: 0, games: 816, studio: 1265 },
  // Middle, height and side of each card, and how far down the screen it comes alive
  steps: [
    [1625, 260],
    [2110, 450],
    [2710, 290, 1],
    [3320, 340],
    [4030, 560, 1],
    [4740, 300],
  ],
  lead: 0.88,
  hurry: 1.2,
  start: [
    [585, 702],
    [630, 702, 0, 0, 0],
  ],
  end: [
    [1130, 5180, 60, 142, 1],
    [1170, 5390, 40, 129, 1],
    [766, 5570, 42, 122, 1],
    [690, 5680, 32, 0, 2],
    [612, 5680, 0, 0, 1],
  ],
}
const phone = {
  height: 5010,
  ...{ lakeTop: 588, skyTop: 740, bank: 850, sea: 239 },
  ...{ top: 840, drawn: 1160, bottom: 4350 },
  links: { home: 0, games: 744, studio: 1150 },
  steps: [
    [1285, 170],
    [1640, 270],
    [2345, 200],
    [2850, 230],
    [3425, 340],
    [3955, 150],
  ],
  lead: 0.74,
  hurry: 1.3,
  start: [
    [107, 678],
    [145, 678, 0, 0, 0],
  ],
  end: [
    [243, 4432, 40, 68, 1],
    [318, 4570, 20, 58, 2],
    [210, 4770, 26, 74, 0],
    [188, 4884, 34, 0, 1],
    [115, 4884, 0, 0, 1],
  ],
}
export const plan = (small) => (small ? phone : desktop)
