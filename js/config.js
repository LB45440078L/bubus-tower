// Everything you may want to personalise lives here.
export const TEXT = {
  title: "Bubu's Tower",
  tagline: 'a little climb under the stars',
  // Shown on the last screen, after all five towers. Make it yours!
  endingTitle: 'You made it!',
  endingMessage: 'Five towers, one very brave Bubu,\nand somebody who was waiting\nat the top the whole time.\n\nI love you.',
  towers: [
    { name: 'Lavender Lighthouse', sub: 'one paw at a time' },
    { name: 'Blossom Tower', sub: 'mind the mushrooms' },
    { name: 'Frosty Spire', sub: 'slippery when cute' },
    { name: 'Caramel Clockwork', sub: 'which door was it?' },
    { name: 'Starlight Keep', sub: 'someone is waiting up there' },
  ],
};

export const LIVES = 5;
export const MAX_LIVES = 9;
// Pesos: every tower holds exactly this much (coins + enemies). Finding all
// three stars multiplies whatever was collected, so a perfect climb pays double.
export const LEVEL_PESOS = 250, STAR_BONUS = 2;
export const COIN_VALUES = [1, 5, 10, 20];
export const FOE_PESOS = { slime: 5, bat: 5, grump: 10 };      // paid once per enemy
export const PESOS_PER_LIFE = 100;

// World measures, in game pixels.
export const COLS = 24, CELL = 40, ROW = 24;
export const CIRC = COLS * CELL;              // once around the tower
export const R_PATH = CIRC / (2 * Math.PI);   // where characters stand
export const R_WALL = 128, R_EDGE = 178;      // tower wall, platform rim

export const PHYS = {
  step: 1 / 120,
  run: 165, accel: 1300, airAccel: 1000, friction: 1500, iceAccel: 480, iceFriction: 220,
  jump: 445, gravity: 1150, fall: 1.25, maxFall: 560, cut: 0.45,
  coyote: 0.1, buffer: 0.13, spring: 720,
  halfW: 11, height: 46, footW: 8,
};
