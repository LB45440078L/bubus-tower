// The soundtrack: small, warm town tunes. Written in C, transposed by `key`.
// A bar is "chord [second chord] | note:length ...", lengths in sixteenths, r = rest.
// `form` is the arrangement: section, how many bars, who sings, and who plays what
// (the playing styles are explained in music.js).
const LULLABY_A = [
  'Cmaj7 | G4:4 C5:4 D5:2 E5:6', 'Am7 | D5:2 C5:2 A4:4 C5:8', 'Fmaj7 | A4:4 C5:4 D5:2 E5:6', 'G7 | D5:12 r:4',
  'Em7 | G5:4 E5:4 D5:2 E5:6', 'Am7 | C5:2 D5:2 E5:4 A5:8', 'Dm7 | G5:2 F5:2 E5:2 D5:2 F5:8', 'G7 | E5:4 D5:4 B4:8'];
const LULLABY_B = [
  'Fmaj7 | A5:6 G5:2 F5:4 E5:4', 'G | D5:4 G5:4 B5:8', 'Em7 | B5:6 A5:2 G5:4 E5:4', 'Am7 | C5:4 E5:4 A5:8',
  'Dm7 | A5:4 F5:2 E5:2 D5:4 F5:4', 'Fm6 | G#5:4 F5:4 D5:4 C5:4', 'Cmaj7 | E5:6 D5:2 C5:4 G4:4', 'Dm7 G7 | A4:4 C5:4 D5:8'];

export const SONGS = {
  // Bubu's lullaby, alone at the piano
  title: { bpm: 70, key: 5, bar: 16, A: LULLABY_A, B: LULLABY_B, form: [
    ['A', 8, 'piano', 'piano:tenths'],
    ['B', 8, 'piano', 'piano:tenths harp:answer strings:pad'],
    ['A', 8, 'flute', 'harp:roll strings:pad bass:soft'],
    ['B', 8, 'violin', 'piano:tenths harp:roll strings:pad bass:soft'],
    ['A', 8, 'box', 'harp:roll strings:pad']] },

  // 1. Lavender Lighthouse: morning in a small harbour. Guitar and flute
  t0: { bpm: 88, key: 7, bar: 16,
    A: ['C | E5:6 D5:2 C5:4 G4:4', 'Em7 | B4:4 D5:4 G5:8', 'Fmaj7 | A5:6 G5:2 E5:4 C5:4', 'G | D5:10 r:2 D5:2 E5:2',
      'Em7 | G5:6 E5:2 D5:4 B4:4', 'Am7 | C5:4 E5:4 A5:6 G5:2', 'Dm7 | F5:6 E5:2 D5:4 A4:4', 'G7 | B4:4 D5:4 F5:4 D5:4',
      'C | E5:6 D5:2 C5:4 G5:4', 'Em7 | G5:4 B5:4 D6:4 B5:4', 'Fmaj7 | C6:6 B5:2 A5:4 E5:4', 'G | G5:4 A5:4 B5:8',
      'F G | A5:4 C6:4 B5:4 D6:4', 'Em7 Am7 | B5:4 G5:4 C6:6 A5:2', 'Dm7 G7 | F5:4 A5:4 G5:4 B4:4', 'C | C5:12 r:4'],
    B: ['Fmaj7 | A5:4 C6:4 E6:6 D6:2', 'G | D6:6 C6:2 B5:8', 'Em7 | G5:4 B5:4 D6:6 B5:2', 'Am7 | C6:12 B5:2 A5:2',
      'Dm7 | F5:4 A5:4 C6:4 D6:4', 'G7 | B5:6 A5:2 G5:8', 'Cmaj7 | E5:4 G5:4 B5:6 G5:2', 'Dm7 G7 | A5:4 F5:4 G5:8'],
    form: [['A', 2, '', 'guitar:pick'],
      ['A', 16, 'flute', 'guitar:pick bass:soft strings:pad'],
      ['B', 8, 'piano', 'guitar:pick bass:soft strings:pad flute:answer perc:shaker'],
      ['A', 16, 'clarinet', 'guitar:pick harp:roll bass:soft perc:shaker cello:guide'],
      ['B', 8, 'violin', 'piano:tenths harp:roll strings:pad bass:soft'],
      ['A', 8, 'guitar', 'harp:roll strings:pad bass:soft']] },

  // 2. Blossom Tower: a waltz under falling petals. Harp and oboe
  t1: { bpm: 112, key: 2, bar: 12,
    A: ['C | G5:8 E5:4', 'G/B | D5:8 G5:4', 'Am7 | C6:6 B5:2 A5:4', 'Em7 | G5:12', 'Fmaj7 | A5:4 G5:4 E5:4', 'C/E | G5:6 E5:2 C5:4', 'Dm7 | D5:4 E5:4 F5:4', 'G7 | D5:12',
      'C | G5:8 E5:4', 'G/B | D5:4 G5:4 B5:4', 'Am7 | C6:4 E6:4 C6:4', 'Em7 | B5:8 G5:4', 'Fmaj7 | A5:6 B5:2 C6:4', 'Dm7 | A5:4 F5:4 D5:4', 'G7 | B4:4 D5:4 F5:4', 'C | E5:12'],
    B: ['Am7 | E5:4 A5:4 C6:4', 'Em7 | B5:8 G5:4', 'Fmaj7 | A5:4 C6:4 E6:4', 'C | D6:2 C6:2 G5:8', 'Dm7 | F5:4 A5:4 D6:4', 'G/B | B5:8 G5:4', 'C | G5:6 A5:2 G5:4', 'C7 | A#5:8 G5:4',
      'Fmaj7 | A5:8 C6:4', 'Fm6 | G#5:8 C6:4', 'Em7 | B5:6 G5:2 E5:4', 'Am7 | A5:12', 'Dm7 | D6:4 C6:4 A5:4', 'G7 | B5:4 A5:4 F5:4', 'C | E5:8 G5:4', 'G7 | D5:12'],
    form: [['A', 4, '', 'harp:roll'],
      ['A', 16, 'oboe', 'harp:roll strings:pad bass:soft'],
      ['B', 16, 'piano', 'guitar:pick strings:pad bass:soft oboe:guide'],
      ['A', 16, 'flute', 'harp:roll pizz:waltz bass:soft perc:shaker flute:answer'],
      ['B', 16, 'violin', 'piano:tenths harp:roll strings:pad bass:soft'],
      ['A', 16, 'harp', 'guitar:pick strings:pad cello:guide']] },

  // 3. Frosty Spire: a canal at night, lamps on the ice. Piano and strings
  t2: { bpm: 76, key: 0, bar: 16,
    A: ['Fmaj7 | C6:4 B5:2 C6:2 E6:4 A5:4', 'Em7 | B5:6 G5:2 D5:8', 'Dm7 | A5:4 G5:2 A5:2 C6:4 F5:4', 'Cmaj7 | G5:6 E5:2 B4:8',
      'Fmaj7 | A5:4 C6:4 E6:4 C6:4', 'E7 | G#5:4 B5:4 D6:6 B5:2', 'Am7 | C6:6 B5:2 G5:4 E5:4', 'Gm7 C7 | A#5:4 D6:4 C6:4 G5:4'],
    B: ['Fmaj7 | A5:8 C6:4 E6:4', 'G | D6:6 E6:2 D6:4 B5:4', 'Em7 | G5:4 B5:4 D6:4 E6:4', 'Am7 | C6:10 B5:2 A5:4',
      'Dm7 | F5:4 A5:4 D6:6 C6:2', 'Fm6 | C6:4 G#5:4 F5:4 D5:4', 'Cmaj7 | E5:4 G5:4 B5:8', 'Gm7 C7 | A#5:8 G5:4 E5:4'],
    form: [['A', 2, '', 'piano:tenths'],
      ['A', 8, 'piano', 'piano:tenths strings:pad'],
      ['A', 8, 'clarinet', 'harp:roll strings:pad bass:soft perc:bells piano:answer'],
      ['B', 8, 'violin', 'piano:tenths strings:pad bass:soft cello:guide'],
      ['A', 8, 'box', 'harp:roll strings:pad bass:soft perc:bells'],
      ['B', 8, 'flute', 'guitar:pick harp:roll strings:pad bass:soft']] },

  // 4. Caramel Clockwork: a cosy workshop. Guitar, clarinet, plucked strings
  t3: { bpm: 94, key: -3, bar: 16, swing: .16,
    A: ['C6 | G5:2 E5:2 r:2 A5:4 G5:2 E5:4', 'A7 | C#5:4 E5:4 G5:6 r:2', 'Dm7 | F5:2 D5:2 r:2 A5:4 F5:2 D5:4', 'G7 | B4:4 D5:4 F5:6 r:2',
      'C6 | G5:2 E5:2 r:2 A5:4 C6:2 A5:4', 'A7 | G5:4 A5:2 G5:2 E5:4 C#5:4', 'Dm7 G7 | F5:4 A5:4 B5:4 D6:4', 'C6 | C6:10 r:6'],
    B: ['F6 | A5:4 C6:4 A5:2 F5:2 D5:4', 'Fm6 | G#5:4 C6:4 G#5:2 F5:2 D5:4', 'C6 | G5:4 E5:4 G5:2 A5:2 C6:4', 'A7 | A5:4 G5:4 E5:8',
      'D7 | F#5:2 A5:2 C6:4 A5:4 F#5:4', 'Dm7 | F5:2 A5:2 C6:4 A5:4 F5:4', 'G7 | B5:4 A5:2 G5:2 F5:4 D5:4', 'G7 | G5:12 r:4'],
    form: [['A', 2, '', 'guitar:pick perc:clock'],
      ['A', 8, 'clarinet', 'guitar:pick bass:soft perc:clock'],
      ['A', 8, 'piano', 'guitar:pick pizz:off bass:soft perc:clock clarinet:answer'],
      ['B', 8, 'flute', 'guitar:pick strings:pad bass:soft perc:clock'],
      ['A', 8, 'guitar', 'piano:tenths pizz:off bass:soft perc:clock'],
      ['B', 8, 'oboe', 'harp:roll guitar:pick strings:pad bass:soft']] },

  // 5. Starlight Keep: almost there. Piano, strings, then the lullaby again
  t4: { bpm: 84, key: 2, bar: 16,
    A: ['Fmaj7 | A4:4 C5:4 G5:6 E5:2', 'G | D5:4 G5:4 B5:8', 'Em7 | B5:4 G5:4 D6:6 B5:2', 'Am7 | C6:6 B5:2 A5:8',
      'Fmaj7 | A5:4 C6:4 E6:6 D6:2', 'G | D6:4 B5:4 G5:4 D6:4', 'C | E6:10 D6:2 C6:4', 'G/B | B5:4 D6:4 G5:8'],
    B: ['Cmaj7 | G5:4 C6:4 D6:2 E6:6', 'Am7 | D6:2 C6:2 A5:4 C6:8', 'Fmaj7 | A5:4 C6:4 D6:2 E6:6', 'G | D6:12 r:4',
      'Em7 | B5:4 E6:4 D6:2 E6:6', 'Am7 | C6:2 D6:2 E6:4 A5:8', 'Dm7 | F5:4 A5:4 C6:4 D6:4', 'G7 | B5:4 D6:4 G5:8'],
    form: [['A', 2, '', 'piano:ostinato'],
      ['A', 8, 'piano', 'piano:ostinato strings:pad'],
      ['A', 8, 'violin', 'piano:ostinato strings:pad bass:soft cello:guide perc:shaker'],
      ['B', 8, 'flute', 'harp:roll guitar:pick strings:pad bass:soft'],
      ['A', 8, 'oboe', 'guitar:pick harp:roll strings:pad bass:soft perc:shaker'],
      ['B', 8, 'violin', 'piano:ostinato harp:roll strings:pad bass:soft cello:guide perc:shaker']] },

  // King Poopington: a tiptoeing, slightly pompous march
  boss: { bpm: 126, key: 0, bar: 16,
    A: ['Am | A4:2 C5:2 E5:2 C5:2 A4:2 G#4:2 A4:4', 'E7 | G#4:2 B4:2 D5:2 B4:2 E5:4 r:4', 'Am | A4:2 C5:2 E5:2 A5:2 G5:2 E5:2 C5:4', 'E7 | B4:2 D5:2 G#4:2 B4:2 E5:4 r:4',
      'Dm | D5:2 F5:2 A5:2 F5:2 D5:2 C#5:2 D5:4', 'Am | C5:2 E5:2 A5:2 E5:2 C5:2 B4:2 C5:4', 'F | A4:2 C5:2 F5:4 E5:2 D#5:2 C5:4', 'E7 | D5:2 C5:2 B4:2 A4:2 G#4:4 r:4'],
    B: ['F | C6:6 A5:2 F5:4 A5:4', 'G | B5:6 G5:2 D5:4 G5:4', 'Am | A5:4 C6:4 B5:2 A5:2 E5:4', 'Am | E5:12 r:4', 'Dm | F5:4 A5:4 D6:6 C6:2', 'Am | C6:4 A5:4 E5:8', 'E7 | G#5:4 B5:4 D6:4 B5:4', 'E7 | E5:4 G#5:4 B5:8'],
    form: [['A', 2, '', 'pizz:off bass:soft perc:clock'], ['A', 8, 'clarinet', 'pizz:off bass:soft perc:clock'], ['A', 8, 'oboe', 'pizz:off guitar:pick bass:soft perc:clock clarinet:answer'],
      ['B', 8, 'violin', 'guitar:pick strings:pad bass:soft cello:guide perc:shaker'], ['A', 8, 'piano', 'pizz:off bass:soft perc:clock'], ['B', 8, 'flute', 'piano:ostinato strings:pad bass:soft perc:shaker']] },

  // the last screen: everybody plays the lullaby together
  ending: { bpm: 76, key: 5, bar: 16, A: LULLABY_A, B: LULLABY_B, form: [
    ['A', 8, 'piano', 'piano:tenths guitar:pick'],
    ['A', 8, 'violin', 'piano:tenths harp:roll strings:pad bass:soft'],
    ['B', 8, 'flute', 'guitar:pick harp:roll strings:pad bass:soft cello:guide'],
    ['A', 8, 'violin', 'piano:tenths guitar:pick harp:roll strings:pad bass:soft perc:shaker flute:answer'],
    ['B', 8, 'box', 'harp:roll strings:pad']] },
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9] };
const pc = s => (PC[s[0]] + (s[1] === '#' ? 1 : 0)) % 12;
export const midi = s => { const m = /^([A-G]#?)(\d)$/.exec(s); return pc(m[1]) + 12 * (+m[2] + 1); };
function chord(name) {
  const m = /^([A-G]#?)([^/]*)(?:\/([A-G]#?))?$/.exec(name), root = pc(m[1]);
  return { name, root, bass: m[3] ? pc(m[3]) : root, tones: KIND[m[2]].map(i => root + i) };
}
export function parseBar(text) {
  const [ch, mel] = text.split('|').map(s => s.trim()); let at = 0;
  const notes = mel.split(/\s+/).map(n => { const [name, len] = n.split(':'), o = { at, len: +len, midi: name === 'r' ? null : midi(name) }; at += o.len; return o; }).filter(n => n.midi !== null);
  return { chords: ch.split(/\s+/).map(chord), notes, length: at };
}
/** Everyone who plays in a song. */
export const players = id => [...new Set(SONGS[id].form.flatMap(([, , lead, w]) => [lead, ...w.split(' ').map(x => x.split(':')[0])]))].filter(n => n && n !== 'perc');
