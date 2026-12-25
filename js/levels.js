// Towers are written as a path: every call places something relative to the
// platform before it, so jumps stay possible by construction.
//   p(gap, up, len, kind)  next platform: gap/len in columns, up in rows
//   A normal jump clears 3 rows with gap 1, or 2 rows with gap 2.
import { COLS, CELL, CIRC, ROW, LEVEL_PESOS, FOE_PESOS } from './config.js';

const LIFT = 1.5;                // lift width in columns, wide enough to stop on
const mod = (a, n) => ((a % n) + n) % n;
export const wrapD = (a, b) => mod(a - b + CIRC / 2, CIRC) - CIRC / 2;   // signed a-b around the tower

class Tower {
  constructor(opt) {
    Object.assign(this, { water: 9, delay: 9, hints: [] }, opt);
    this.plats = []; this.walls = []; this.items = []; this.foes = [];
    this.doors = []; this.checks = []; this.springs = [];
    this.dir = 1; this.links = 0;
    this.cur = this.add(0, 0, COLS, 'stone');
    this.checks.push({ x: CELL * 1.5, y: 0, start: true });
  }
  add(c, row, len, kind, extra = {}) {
    const o = { c, row, len, kind, x: (c + len / 2) * CELL, y: row * ROW, w: len * CELL, ...extra };
    this.plats.push(o);
    return o;
  }
  at(c, row, len, kind = 'stone') { this.cur = this.add(c, row, len, kind); return this; }
  next(gap, len) { return this.dir > 0 ? this.cur.c + this.cur.len + gap : this.cur.c - gap - len; }
  p(gap, up, len, kind = 'stone') { return this.at(this.next(gap, len), this.cur.row + up, len, kind); }
  turn() { this.dir *= -1; return this; }
  side(fn) { const { cur, dir } = this; fn(this); this.cur = cur; this.dir = dir; return this; }
  // things that move you
  lift(up) {
    const c = this.next(0, LIFT), row = this.cur.row;
    this.cur = this.add(c, row, LIFT, 'lift', { y0: row * ROW, y1: (row + up) * ROW });
    this.cur = { c, len: LIFT, row: row + up };
    return this;
  }
  mover(gap, up, len, range, time = 4) {
    const c = this.next(gap, len), row = this.cur.row + up, d = this.dir;
    this.add(c, row, len, 'cloud', { x0: (c + len / 2) * CELL, range: range * CELL * d, time });
    this.cur = { c: c + range * d, len, row };
    return this;
  }
  spring(off = 0) { this.springs.push({ x: this.mid(off), y: this.top }); return this; }
  door(up, len = 3) {
    const id = this.links++, a = { x: this.mid(), y: this.top, id };
    this.at(this.cur.c + 12 + Math.floor((this.cur.len - len) / 2), this.cur.row + up, len);
    const b = { x: this.mid(), y: this.top, id };
    a.to = b; b.to = a; this.doors.push(a, b);
    return this;
  }
  wall(rows = 2, off = null) {   // solid block, by default on the far end
    const c = off ?? (this.dir > 0 ? this.cur.len - 1 : 0);
    this.walls.push({ x: (this.cur.c + c + .5) * CELL, y: this.top, w: CELL, h: rows * ROW, kind: 'wall', dx: 0, dy: 0 });
    return this;
  }
  exit() { this.goal = { x: this.mid(), y: this.top }; this.rows = this.cur.row; this.mint(); return this; }
  /** Gives every coin a value so that the tower is worth exactly LEVEL_PESOS. */
  mint() {
    for (const f of this.foes) f.worth = FOE_PESOS[f.kind] || 0;
    const coins = this.items.filter(i => i.kind === 'coin'), left = LEVEL_PESOS - this.foes.reduce((s, f) => s + f.worth, 0);
    // a few P20, some P1, and the rest P5 with as many P10 as it takes
    let mix = null;
    for (let n20 = 3; n20 >= 0 && !mix; n20--) for (const n1 of [5, 10, 0, 15]) {
      const rest = coins.length - n20 - n1, n10 = (left - 20 * n20 - n1 - 5 * rest) / 5;
      if (rest >= 0 && Number.isInteger(n10) && n10 >= 0 && n10 <= rest) { mix = { n20, n1, n10 }; break; }
    }
    if (!mix) throw Error(`cannot split P${left} over ${coins.length} coins`);
    // the harder a coin is to reach, the more it is worth
    const by = [...coins].sort((a, b) => b.hard - a.hard || b.y - a.y);
    for (const c of coins) c.value = 5;
    for (let k = 0; k < mix.n20; k++) {              // one treasure in each third of the climb
      const zone = by.filter(c => c.value === 5 && Math.min(mix.n20 - 1, Math.floor(c.y / this.goal.y * mix.n20)) === k); (zone[0] || by.find(c => c.value === 5)).value = 20;
    }
    by.filter(c => c.value === 5).slice(0, mix.n10).forEach(c => { c.value = 10; });
    [...coins].sort((a, b) => a.y - b.y).filter(c => c.value === 5).slice(0, mix.n1).forEach(c => { c.value = 1; });
  }
  // things on the current platform
  get top() { return this.cur.row * ROW; }
  mid(off = 0) { return (this.cur.c + this.cur.len / 2 + off) * CELL; }
  item(kind, off = 0, up = 1) { this.items.push({ kind, x: this.mid(off), y: this.top + up * ROW, hard: ({ crumble: 3, ice: 1, beltL: 1, beltR: 1 }[this.cur.kind] || 0) + (up > 2 ? 2 : 0) }); return this; }
  coin(n = this.cur.len, up = 1) { for (let i = 0; i < n; i++) this.item('coin', (i - (n - 1) / 2) * .8, up); return this; }
  star(off, up) { return this.item('star', off, up); }
  check(off = 0) { this.checks.push({ x: this.mid(off), y: this.top }); return this; }
  foe(kind, o = {}) {
    const m = Math.max(16, this.cur.len * CELL / 2 - 16);
    this.foes.push({ kind, x: this.mid(o.off || 0), y: this.top, cx: this.mid(), range: m, hp: 1, ...o });
    return this;
  }
  slime(o) { return this.foe('slime', { speed: 38, ...o }); }
  grump(o) { return this.foe('grump', { speed: 58, hp: 2, ...o }); }
  ball(o) { return this.foe('ball', { speed: 46, hop: 62, ...o }); }
  bat(up = 2, o = {}) { return this.foe('bat', { y: this.top + up * ROW, speed: 55, range: 0, ...o }); }
}

const T1 = () => new Tower({
  water: 8, delay: 12, sky: ['#0d0f33', '#2b2566', '#6a4a9c', '#e08ab8'],
  hints: [[0, 'Arrows / A D to move, Space to jump', 'Arrows to move, JUMP to jump'], [4, 'X swings the hammer', 'BONK swings the hammer'],
    [10, 'Stand on the golden lift and press Up'], [22, 'Press Up to go through a door'], [40, 'Almost there!']],
})
  .at(4, 2, 4).coin(3).p(1, 2, 3).coin(2).p(1, 2, 5).slime().coin(3, 3).p(1, 3, 3).coin(2)
  .p(1, 2, 3).check().lift(6).p(0, 0, 4).coin(3).p(1, 2, 4).slime()
  .side(t => t.turn().p(-2, 3, 2).star(0, 1.3))
  .p(1, 2, 3).coin(3).door(0, 4).check(1.4)
  .p(1, 3, 3).coin(2).p(1, 2, 5).slime().item('heart', 1.5, 1).p(1, 2, 3).coin()
  .turn().p(-1, 3, 4).coin(3).p(1, 2, 3).lift(7).p(0, 0, 4).slime().check(-1)
  .p(1, 3, 3).coin().p(1, 2, 3).side(t => t.p(1, 3, 2).star(0, 1.3))
  .turn().p(-1, 3, 4).coin(4).p(1, 2, 3, 'crumble').coin(2).p(1, 2, 4).ball()
  .p(1, 3, 3).coin(2).p(1, 2, 4).slime().item('shield', 0, 1).p(1, 2, 3).door(0, 4).coin(3)
  .side(t => t.turn().p(1, 2, 2, 'crumble').star(0, 1.3)).p(1, 3, 3).coin(3).p(1, 2, 5).exit();

const T2 = () => new Tower({
  water: 9.5, delay: 10, sky: ['#150f38', '#40205e', '#8f3f82', '#ffa0a8'],
  hints: [[0, 'Mushrooms are very bouncy'], [14, 'Cracked ledges fall. Keep moving!'], [24, 'Spiky balls knock you out. A hammer hit makes them dizzy']],
})
  .at(4, 2, 3).coin(2).p(1, 2, 4).spring(1).p(0, 7, 4).coin(4).p(1, 2, 4).slime().check(-1)
  .p(1, 2, 2, 'crumble').coin(1).p(1, 2, 2, 'crumble').coin(1).p(1, 2, 2, 'crumble').coin(1).p(1, 2, 5).ball()
  .side(t => t.turn().p(-2, 3, 2, 'crumble').star(0, 1.3))
  .p(1, 2, 3).check().lift(7).p(0, 0, 4).coin(3).p(1, 2, 5).ball().coin(3, 3)
  .turn().p(-1, 3, 3).item('heart').p(1, 2, 3).spring(-.5).p(0, 7, 4).slime().p(1, 1, 3).door(2, 4).check(1.4)
  .p(1, 2, 2, 'crumble').coin(1).p(2, 1, 2, 'crumble').coin(1).p(1, 2, 4).slime().coin(3, 3)
  .p(1, 2, 3).coin(2).side(t => t.p(2, 1, 2, 'crumble').star(0, 1.3))
  .turn().p(-1, 3, 5).ball().p(1, 2, 3).check().spring(-1).p(0, 7, 3).coin(3)
  .p(1, 2, 4).grump().p(1, 2, 3).item('snow').lift(6).p(0, 0, 4).coin(3)
  .p(1, 2, 2, 'crumble').p(1, 2, 2, 'crumble').coin(1).p(1, 2, 5).ball().side(t => t.turn().p(-2, 3, 2).star(0, 1.3))
  .p(1, 2, 3).coin(3).door(0, 5).exit();

const T3 = () => new Tower({
  water: 10.5, delay: 9, sky: ['#071735', '#12406a', '#2f7f9e', '#a8f0e0'],
  hints: [[0, 'Ice! Bubu slides a little'], [12, 'Hop on the clouds'], [22, 'Bats can be bonked too']],
})
  .at(4, 2, 4, 'ice').coin(3).p(1, 2, 3, 'ice').coin(2).p(1, 2, 5).slime().p(1, 2, 4, 'ice').coin(3)
  .p(1, 2, 3).check().mover(1, 1, 2, 4).item('coin', -2, 1.4).item('coin', 0, 1.4).p(1, 1, 4).bat(3).coin(3)
  .p(1, 3, 3, 'ice').lift(7).p(0, 0, 3).check().p(1, 2, 4, 'ice').coin(4).side(t => t.p(1, 3, 2, 'ice').star(0, 1.3))
  .turn().p(-1, 3, 3).bat(2).p(1, 2, 3, 'ice').coin(2).mover(1, 1, 2, 5, 5).p(1, 1, 4).slime().item('heart', 1)
  .p(1, 2, 3).door(0, 4).check(1.4).p(1, 2, 4, 'ice').ball().p(1, 3, 3, 'ice').coin(3)
  .p(1, 2, 3).spring(.5).p(0, 7, 4, 'ice').coin(3).bat(3).p(1, 2, 3).side(t => t.turn().p(-1, 3, 2, 'crumble').star(0, 1.3))
  .mover(1, 1, 2, 4, 3.6).p(1, 1, 3).check().item('shield', 1)
  .p(1, 2, 3, 'ice').coin(2).p(1, 2, 5, 'ice').grump().p(1, 2, 2, 'crumble').coin(1).p(1, 2, 3).lift(8).p(0, 0, 4).coin(3)
  .turn().p(-1, 3, 4, 'ice').bat(2).coin(3).p(1, 2, 3, 'ice').mover(1, 1, 2, 4, 3.4).p(1, 1, 4).ball()
  .side(t => t.turn().p(-1, 3, 2).star(0, 1.3)).p(1, 3, 3, 'ice').coin(3).p(1, 2, 5).exit();

const T4 = () => new Tower({
  water: 11, delay: 9, sky: ['#1a0d30', '#4a1f52', '#a04a58', '#ffc070'],
  hints: [[0, 'Belts carry you along'], [16, 'A wall! Try the door instead']],
})
  .at(4, 2, 4, 'beltR').coin(3).p(1, 2, 3).p(1, 2, 5, 'beltL').coin(4).p(1, 2, 5).slime().wall(2).p(1, 2, 3).check()
  .lift(6).p(0, 0, 5).coin(2).wall(4).door(0, 5).ball().p(1, 2, 3).coin(2)
  .p(1, 2, 4, 'beltL').coin(3).p(1, 3, 3).check().side(t => t.p(1, 2, 2, 'crumble').star(0, 1.3))
  .turn().p(-1, 3, 5, 'beltR').coin(3).p(1, 2, 4).grump().p(1, 2, 3).lift(7).p(0, 0, 3).item('heart')
  .p(1, 2, 5, 'beltR').ball().p(1, 2, 3).check().door(2, 4).slime()
  .p(1, 2, 4, 'beltL').coin(4).mover(1, 1, 2, 4, 3.6).p(1, 1, 4).bat(2)
  .p(1, 3, 3).spring(.5).p(0, 7, 5).coin(2).wall(3).door(0, 4).check(1.4).coin(2)
  .side(t => t.turn().p(1, 2, 2, 'crumble').star(0, 1.3))
  .p(1, 2, 5, 'beltL').ball().p(1, 2, 3).item('snow').lift(8).p(0, 0, 4).grump()
  .p(1, 2, 2, 'crumble').coin(1).p(1, 2, 2, 'crumble').coin(1).p(1, 3, 4, 'beltL').coin(3).p(1, 2, 3).check()
  .turn().p(-1, 3, 4, 'beltR').bat(2).coin(3).p(1, 2, 5).ball().side(t => t.turn().p(-1, 3, 2).star(0, 1.3))
  .p(1, 2, 3).door(2, 4).coin(3).p(1, 2, 3).lift(6).p(0, 0, 5).exit();

const T5 = () => new Tower({
  water: 12, delay: 8, final: true, sky: ['#05071c', '#171552', '#3f2f8c', '#c080d8'],
  hints: [[0, 'The last tower. You can do it!'], [70, 'I can see somebody up there...']],
})
  .at(4, 2, 3).coin(2).p(1, 3, 3, 'ice').coin(2).p(1, 2, 2, 'crumble').p(1, 2, 5).grump().p(1, 2, 3).spring(.5)
  .p(0, 7, 4).check(-1).coin(2).mover(1, 1, 2, 4, 3.4).p(1, 1, 5, 'beltL').ball().p(1, 2, 3).coin(3).door(2, 4).slime()
  .p(1, 3, 3, 'ice').side(t => t.p(1, 2, 2, 'crumble').star(0, 1.3)).turn().p(-1, 3, 3).check().lift(7).p(0, 0, 4).bat(2).coin(3)
  .p(1, 2, 2, 'crumble').coin(1).p(2, 1, 2, 'crumble').coin(1).p(1, 2, 5).ball().p(1, 2, 3).item('heart').spring(-.5)
  .p(0, 7, 5).wall(2).door(0, 5).check(1.6).grump().p(1, 2, 4, 'beltL').coin(3).mover(1, 1, 2, 5, 4).p(1, 1, 3).bat(3).coin(2)
  .p(1, 3, 4, 'ice').ball().side(t => t.turn().p(-1, 3, 2, 'crumble').star(0, 1.3)).p(1, 2, 3).check().lift(8).p(0, 0, 4).item('shield')
  .turn().p(-1, 3, 5, 'beltR').ball().p(1, 2, 3, 'ice').coin(2).p(1, 2, 2, 'crumble').p(1, 2, 4).grump().coin(3, 3)
  .p(1, 2, 3).door(2, 4).check(1.4).p(1, 2, 3).spring(.5).p(0, 7, 3).coin(3).mover(1, 1, 2, 4, 3.2).p(1, 1, 5).ball().bat(4)
  .side(t => t.turn().p(-2, 3, 2).star(0, 1.3)).p(1, 2, 3).item('snow').lift(9).p(0, 0, 4).coin(4)
  .p(1, 3, 3, 'ice').coin(2).p(1, 2, 2, 'crumble').coin(1).p(1, 2, 6).exit();

// The roof garden where King Poopington waits: one round floor and four ledges.
const ARENA = () => {
  const t = new Tower({ water: 0, arena: true, final: true, sky: ['#0a0a22', '#2a1746', '#5b3560', '#c2b45e'] });
  for (const c of [5, 11, 17, 23]) t.add(c, 3, 2, 'stone');
  t.goal = { x: 0, y: 11 * ROW }; t.rows = 11; return t;
};
export const BOSS_LEVEL = 5;
export const TOWERS = [T1, T2, T3, T4, T5, ARENA];
export { mod };
