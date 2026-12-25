// Everything you may want to personalise lives here.
export const TEXT = {
  title: "Bubu's Tower",
  tagline: 'a little climb under the stars',
  // Shown on the very last screen. Make it yours!
  endingTitle: 'Together again',
  endingMessage: 'Five towers, one very brave Bubu,\nand one bear who never stopped waiting.\n\nI love you infinitely, my Bubu.',
  names: { bubu: 'Bubu', dudu: 'Dudu', king: 'King Poopington', shadow: '???' },
  // little notes from Dudu, one after each of the first four towers
  notes: ['I can see your lantern from up here. Keep climbing, my love!', 'A petal landed on my window. I am keeping it for you.',
    'It is cold up here, but thinking of your hugs keeps me warm.', 'I heard your hammer! One more tower, Bubu. I am right here.'],
  boss: { name: 'King Poopington', sub: 'the First, and hopefully the last',
    rounds: ['Jump over his waves. When he is dizzy, hammer him!', 'Bonk the piggies! They fly straight back at him', "Catch Dudu's heart, then swing with all your love"] },
  towers: [
    { name: 'Lavender Lighthouse', sub: 'one paw at a time' },
    { name: 'Blossom Tower', sub: 'mind the mushrooms' },
    { name: 'Frosty Spire', sub: 'slippery when cute' },
    { name: 'Caramel Clockwork', sub: 'which door was it?' },
    { name: 'Starlight Keep', sub: 'someone is waiting up there' },
  ],
};

// The story, line by line: [who speaks, what they say]. Keep the number of lines
// in each scene (story.js moves the actors in between), change the words freely.
export const STORY = {
  intro: [
    [null, 'By a quiet sea, under a very big moon, lived a little panda named Bubu.'],
    [null, 'And Bubu loved Dudu, the brown bear, more than all the stars in the sky.'],
    ['dudu', 'Look, Bubu! The moon came out just for us.'],
    ['bubu', 'Will we always watch it together?'],
    ['dudu', 'Always. Paw promise.'],
    ['shadow', 'So much love in one place. It STINKS!'],
    ['shadow', 'But that bear would make a lovely pillow. MWAHAHA!'],
    ['dudu', 'BUBUUU!'],
    ['bubu', 'DUDU! NO!'],
    [null, 'The mysterious creature locked Dudu at the top of the fifth tower, far above the clouds.'],
    ['dudu', 'My love will come for me. I will wait right here, Bubu.'],
    ['bubu', 'Hold on, Dudu. I am coming to get you!'],
  ],
  reunion: [
    ['bubu', 'Dudu! I found you!'],
    ['dudu', 'BUBU! You climbed five whole towers for me?'],
    ['bubu', 'I would climb five hundred.'],
    ['dudu', 'I counted the stars every night, and every single one looked like you.'],
    ['dudu', 'I love you infinitely my Bubu'],
    ['bubu', 'I love you too, Dudu. Nobody will ever take you away again.'],
  ],
  challenge: [
    ['shadow', 'Ahem. That bear was my favourite pillow.'],
    ['king', 'I am KING POOPINGTON the First, ruler of everything that stinks!'],
    ['king', 'I have 150 pesos in my royal pocket, and you will never get them!'],
    ['dudu', 'So THAT is what I smelled for five towers.'],
    ['king', 'How dare you! To the roof, if you are brave enough!'],
    ['dudu', 'We can go home now, Bubu. Or we can teach him some manners first.'],
  ],
  victory: [
    ['dudu', 'You did it! He flew away like a balloon!'],
    ['dudu', 'He dropped his crown. It looks so much better on you.'],
    ['bubu', 'Come on, my love. Let us go home.'],
  ],
  home: [
    [null, 'And so Bubu and Dudu went home, paw in paw.'],
    ['bubu', 'Same sea, same moon...'],
    ['dudu', '...and the same promise. Always.'],
    ['dudu', 'I love you infinitely my Bubu'],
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
export const BOSS_PESOS = 150;             // King Poopington's pocket money, paid once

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
