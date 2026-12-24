// The soundtrack, written in C and transposed by `key` (semitones).
// A bar is "chord | note:length ...", lengths in sixteenths, r = rest.
// `form` lists the passes of a loop: which section, who sings, what plays along.
const THEME_A = [
  'Cmaj7 | G4:4 C5:4 D5:2 E5:6', 'Am7 | D5:2 C5:2 A4:4 C5:8', 'Fmaj7 | A4:4 C5:4 D5:2 E5:6', 'G7 | D5:12 r:4',
  'Em7 | G5:4 E5:4 D5:2 E5:6', 'Am7 | C5:2 D5:2 E5:4 A5:8', 'Dm7 | G5:2 F5:2 E5:2 D5:2 F5:8', 'G7 | E5:4 D5:4 B4:8'];
const THEME_B = [
  'Fmaj7 | A5:6 G5:2 F5:4 E5:4', 'G | D5:4 G5:4 B5:8', 'Em7 | B5:6 A5:2 G5:4 E5:4', 'Am7 | C5:4 E5:4 A5:8',
  'Dm7 | A5:4 F5:2 E5:2 D5:4 F5:4', 'Fm6 | G#5:4 F5:4 D5:4 C5:4', 'Cmaj7 | E5:6 D5:2 C5:4 G4:4', 'G7 | A4:4 B4:4 D5:4 G5:4'];

export const SONGS = {
  // Bubu's lullaby: the theme everything else comes back to
  title: { bpm: 74, key: 5, bar: 16, swing: 0, A: THEME_A, B: THEME_B,
    arp: '0.2.4.2.3.2.4.2.', arpBy: 'bell', bass: '0.......2.......', drums: {},
    form: [['A', 'bell', 'pad arp'], ['A', 'flute', 'pad arp bass'], ['B', 'flute', 'pad arp bass'], ['A', 'bell', 'pad arp bass harmony']] },

  // 1. Lavender Lighthouse: a stroll by the sea
  t0: { bpm: 100, key: 5, bar: 16, swing: .16, A: THEME_A, B: THEME_B,
    arp: '0.3.2.4.0.3.2.4.', arpBy: 'pluck', bass: '0..0..2.0..0..4.', drums: { k: 'x.......x.x.....', s: '....x.......x...', h: '..x...x...x...x.' },
    form: [['A', '', 'pad arp bass'], ['A', 'bell', 'pad arp bass drums'], ['A', 'lead', 'pad arp bass drums harmony'], ['B', 'flute', 'pad arp bass drums'], ['A', 'lead', 'pad arp bass drums harmony'], ['B', 'bell', 'pad bass drums']] },

  // 2. Blossom Tower: a waltz for mushrooms
  t1: { bpm: 138, key: 2, bar: 12, swing: 0,
    A: ['C | E5:4 G5:4 C6:4', 'G/B | B5:6 A5:2 G5:4', 'Am | C6:4 B5:4 A5:4', 'Em | G5:8 E5:4', 'F | A5:4 G5:2 F5:2 E5:4', 'C | G5:4 E5:4 C5:4', 'D7 | F#5:4 A5:4 C6:4', 'G7 | B5:8 r:4',
      'C | E5:4 G5:4 C6:4', 'G/B | D6:6 C6:2 B5:4', 'Am | C6:4 E6:4 A5:4', 'Em | B5:8 G5:4', 'F | A5:4 C6:4 F5:4', 'Dm7 | F5:4 A5:4 D6:4', 'G7 | B5:4 G5:4 D6:4', 'C | C6:12'],
    B: ['Am | A5:6 B5:2 C6:4', 'Am/G | E6:8 C6:4', 'Em | B5:6 C6:2 B5:4', 'Em | G5:12', 'F | A5:6 B5:2 C6:4', 'C/E | G5:8 E5:4', 'Dm7 | F5:4 E5:4 D5:4', 'G7 | G5:12',
      'Am | A5:6 B5:2 C6:4', 'Am/G | E6:8 C6:4', 'Em | D6:4 B5:4 G5:4', 'E7 | E6:12', 'F | C6:4 A5:4 F5:4', 'G7 | D6:4 B5:4 G5:4', 'C | E6:4 D6:4 C6:4', 'G7 | B5:6 A5:2 G5:4'],
    arp: '....2.3.4.3.', arpBy: 'pluck', bass: '0...........', drums: { k: 'x...........', t: '....x...x...', h: '......x...x.' },
    form: [['A', 'bell', 'pad arp bass'], ['A', 'flute', 'pad arp bass drums harmony'], ['B', 'lead', 'pad arp bass drums'], ['A', 'bell', 'pad arp bass drums harmony'], ['B', 'flute', 'pad arp bass']] },

  // 3. Frosty Spire: glassy and hushed
  t2: { bpm: 92, key: 2, bar: 16, swing: 0,
    A: ['Am9 | E5:2 A5:2 B5:4 C6:6 B5:2', 'Fmaj7 | A5:4 E5:4 C5:8', 'Cmaj7 | G5:2 C6:2 D6:4 E6:6 D6:2', 'G | B5:4 G5:4 D5:8', 'Am9 | E6:4 D6:2 C6:2 B5:4 A5:4', 'Fmaj7 | C6:6 B5:2 A5:8', 'Dm7 | F5:4 A5:4 D6:4 C6:4', 'E7 | B5:8 G#5:8'],
    B: ['Fmaj7 | A5:4 C6:4 E6:8', 'G | D6:6 C6:2 B5:8', 'Em7 | G5:4 B5:4 D6:8', 'Am7 | C6:6 B5:2 A5:8', 'Fmaj7 | A5:4 C6:4 F6:4 E6:4', 'G | D6:4 B5:4 G5:8', 'Am | A5:4 B5:4 C6:4 D6:4', 'E7 | E6:8 D6:4 B5:4'],
    arp: '0123432101234321', arpBy: 'bell', bass: '0.......0.....2.', drums: { k: 'x.........x.....', t: '........x.......', h: 'x..x..x.x..x..x.' },
    form: [['A', '', 'pad arp'], ['A', 'bell', 'pad arp bass'], ['A', 'flute', 'pad arp bass drums'], ['B', 'flute', 'pad arp bass drums harmony'], ['A', 'bell', 'pad bass drums'], ['B', 'lead', 'pad arp bass drums harmony']] },

  // 4. Caramel Clockwork: tick, tock, tiptoe
  t3: { bpm: 116, key: -3, bar: 16, swing: .3,
    A: ['C6 | E5:2 r:2 G5:2 A5:2 r:2 G5:2 E5:4', 'A7 | C#5:2 r:2 E5:2 G5:2 r:2 E5:2 C#5:4', 'Dm7 | D5:2 r:2 F5:2 A5:2 r:2 F5:2 D5:4', 'G7 | B4:2 D5:2 F5:2 D5:2 G5:4 r:4',
      'C6 | E5:2 r:2 G5:2 A5:2 r:2 C6:2 A5:4', 'A7 | G5:2 r:2 E5:2 C#5:2 r:2 E5:2 G5:4', 'Dm7 | F5:2 E5:2 D5:2 A4:2 F5:4 D5:4', 'G7 | G5:4 D5:4 B4:4 r:4'],
    B: ['F6 | A5:4 C6:4 A5:2 F5:2 D5:4', 'Fm6 | G#5:4 C6:4 G#5:2 F5:2 D5:4', 'C6 | G5:4 E5:4 G5:2 A5:2 C6:4', 'A7 | A5:4 G5:4 E5:4 C#5:4', 'D7 | F#5:2 A5:2 C6:2 A5:2 F#5:4 D5:4', 'Dm7 | F5:2 A5:2 C6:2 A5:2 F5:4 D5:4', 'G7 | B5:4 A5:2 G5:2 F5:4 D5:4', 'G7 | G5:2 r:2 G5:2 r:2 B5:4 r:4'],
    arp: '..2...3...2...4.', arpBy: 'pluck', bass: '0...2...0...4...', drums: { k: 'x.......x.......', s: '....x.......x..x', t: 'x...x...x...x...', h: '..x...x...x...x.' },
    form: [['A', '', 'arp bass drums'], ['A', 'pluck', 'arp bass drums'], ['A', 'lead', 'pad arp bass drums harmony'], ['B', 'flute', 'pad arp bass drums'], ['A', 'bell', 'pad arp bass drums harmony'], ['B', 'lead', 'pad bass drums']] },

  // 5. Starlight Keep: the brave one. The lullaby returns in its B section
  t4: { bpm: 126, key: 5, bar: 16, swing: 0,
    A: ['Am | A5:6 E5:2 A5:2 B5:2 C6:4', 'F | C6:6 B5:2 A5:4 F5:4', 'C | G5:6 E5:2 G5:2 A5:2 C6:4', 'G | B5:8 D6:4 B5:4', 'Am | C6:6 B5:2 C6:2 D6:2 E6:4', 'F | D6:2 C6:2 A5:4 F5:4 A5:4', 'Dm7 | F5:4 A5:4 D6:4 C6:4', 'E7 | B5:4 G#5:4 E5:4 B5:4'],
    B: ['C | G5:4 C6:4 D6:2 E6:6', 'Am7 | D6:2 C6:2 A5:4 C6:8', 'Fmaj7 | A5:4 C6:4 D6:2 E6:6', 'G | D6:12 r:4', 'Em7 | B5:4 E6:4 D6:2 E6:6', 'Am7 | C6:2 D6:2 E6:4 A5:8', 'Dm7 | F5:4 A5:4 C6:4 D6:4', 'E7 | E6:8 D6:4 B5:4'],
    arp: '0.2.3.2.4.2.3.2.', arpBy: 'pluck', bass: '0.0.0.0.0.0.2.4.', drums: { k: 'x...x...x...x...', s: '....x.......x.x.', h: 'x.x.x.x.x.x.x.x.' },
    form: [['A', '', 'pad arp bass drums'], ['A', 'lead', 'pad arp bass drums'], ['A', 'lead', 'pad arp bass drums harmony'], ['B', 'flute', 'pad arp bass'], ['B', 'lead', 'pad arp bass drums harmony'], ['A', 'bell', 'pad arp bass drums harmony']] },

  // the last screen: the lullaby, grown up
  ending: { bpm: 82, key: 5, bar: 16, swing: .08, A: THEME_A, B: THEME_B,
    arp: '0.2.3.4.3.2.4.3.', arpBy: 'pluck', bass: '0.....0.2...4...', drums: { k: 'x.......x.......', t: '....x.......x...', h: '..x...x...x...x.' },
    form: [['A', 'flute', 'pad arp bass harmony'], ['B', 'bell', 'pad arp bass drums'], ['A', 'lead', 'pad arp bass drums harmony'], ['B', 'flute', 'pad arp bass drums harmony']] },
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], m9: [0, 3, 7, 10, 14] };
const pc = s => (PC[s[0]] + (s[1] === '#' ? 1 : 0)) % 12;
export const midi = s => { const m = /^([A-G]#?)(\d)$/.exec(s); return pc(m[1]) + 12 * (+m[2] + 1); };
export function parseBar(text) {
  const [ch, mel] = text.split('|').map(s => s.trim()), m = /^([A-G]#?)([^/]*)(?:\/([A-G]#?))?$/.exec(ch), root = pc(m[1]);
  let at = 0;
  const notes = mel.split(/\s+/).map(n => { const [name, len] = n.split(':'), o = { at, len: +len, midi: name === 'r' ? null : midi(name) }; at += o.len; return o; }).filter(n => n.midi !== null);
  return { chord: ch, root, bass: m[3] ? pc(m[3]) : root, tones: KIND[m[2]].map(i => root + i), notes, length: at };
}
