// King Poopington the First. Nine hearts, three rounds, and a different trick to
// open him up in each one:
//   1. he leaps at Bubu and sends waves of stink both ways around the tower.
//      After three leaps he is dizzy: hammer time.
//   2. he hovers on a cloud, out of reach, and calls his piggies.
//      A bonked piggy (or a batted bomb) flies straight back at him.
//   3. he spins inside a shield of stink. Dudu throws hearts: a hammer full of
//      love goes through anything.
// No drawing and no sound here, only state and events, like world.js.
import { CIRC } from './config.js';
import { mod, wrapD } from './levels.js';

export const BOSS_HP = 9;
const HALF = 26, TALL = 48, THRONE = 128;
const LEAP = .85, FLY = .5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HARMFUL = new Set(['wait', 'crouch', 'air', 'splat', 'throne', 'rev', 'spin']);

export class Boss {
  constructor(w, phase = 1) {
    this.w = w; this.phase = phase; this.hp = BOSS_HP - (phase - 1) * 3;
    this.x = mod(w.p.x + 210, CIRC); this.y = 320; this.vy = 0; this.face = -1;
    this.pigs = []; this.bombs = []; this.waves = []; this.gifts = []; this.shots = [];
    this.hit = 0; this.squash = 0; this.age = 0; this.left = 0; this.hops = 0; this.bops = 0;
    this.pigT = 0; this.bombT = 0; this.giftT = 0; this.scale = 1; this.seed = 7;
    this.dudu = { x: mod(w.p.x - 90, CIRC), y: 108, face: 1, throw: 9 };
    this.go('drop');
  }
  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  go(st) { this.st = st; this.t = 0; }
  emit(type, x = this.x, y = this.y, n) { this.w.emit(type, x, y, n); }
  get shielded() { return this.phase === 3 && HARMFUL.has(this.st) || this.st === 'pant'; }

  step(dt) {
    const p = this.w.p; if (this.w.gentle) dt *= .8;
    this.t += dt; this.age += dt; this.hit = Math.max(0, this.hit - dt); this.squash *= Math.exp(-dt * 9);
    const d = wrapD(p.x, this.x);
    if (['wait', 'crouch', 'throne', 'rev', 'pant'].includes(this.st)) this.face = Math.sign(d) || 1;
    this['s_' + this.st](dt, d, p);
    this.x = mod(this.x, CIRC);
    this.court(dt, p); this.helper(dt, p);
    if (HARMFUL.has(this.st) && Math.abs(wrapD(p.x, this.x)) < HALF + 7 && p.y < this.y + TALL - 4 && p.y + 42 > this.y) this.w.hurt(this.x);
  }

  // --- what he does --------------------------------------------------------
  begin() {
    this.hops = 0; this.bops = 0; this.emit('say', this.x, this.y, this.phase);
    if (this.phase === 1) this.go('wait');
    if (this.phase === 2) { this.pigT = .9; this.bombT = 4; this.go('rise'); this.gift('heart'); }
    if (this.phase === 3) { this.giftT = 2.5; this.go('rev'); this.gift('heart'); }
  }
  s_drop(dt) {                                         // the grand entrance
    if (this.t < 1.7) return;
    this.vy -= 1500 * dt; this.y += this.vy * dt;
    if (this.y <= 0) { this.y = 0; this.vy = 0; this.slam(false); this.go('greet'); }
  }
  s_greet() { if (this.t > 1) this.begin(); }
  s_wait() { if (this.t > .45) { this.go('crouch'); this.emit('ready'); } }
  s_crouch(dt, d) { if (this.t > .5) this.leap(clamp(d, -210, 210)); }
  leap(by) { this.from = this.x; this.by = by; this.face = Math.sign(by) || 1; this.go('air'); this.emit('leap'); }
  s_air() {
    const q = Math.min(1, this.t / LEAP); this.x = this.from + this.by * q; this.y = 4 * 130 * q * (1 - q);
    if (q < 1) return;
    this.y = 0; const angry = this.hops >= 0; this.slam(angry); this.hops++; this.go('splat');
    if (this.phase === 3) for (const k of [-1, 1]) this.bomb(this.w.p.x + k * 70);
  }
  s_splat() { if (this.t > .35) { if (this.phase === 3) this.go('rev'); else if (this.hops >= 3) this.dizzy(2); else this.go('wait'); } }
  dizzy(cap) { this.left = cap; this.go('dizzy'); this.emit('dizzy', this.x, this.y + 50); }
  s_dizzy(dt, d) {
    if (this.t < 3) return;
    if (this.phase === 1) { this.hops = -1; this.leap(-(Math.sign(d) || 1) * 170); }      // hops away first
    else if (this.phase === 2) { this.bops = 0; this.pigT = 1; this.bombT = 3; this.go('rise'); }
    else { this.giftT = Math.min(this.giftT, 2); this.go('rev'); }
  }
  s_mad(dt, d, p) {
    if (this.t < dt * 1.5 && Math.abs(d) < 130 && p.state === 'play') { p.vx = (Math.sign(d) || 1) * 300; p.vy = 220; p.ground = null; }
    if (this.y > 0) this.y = Math.max(0, this.y - 300 * dt);
    if (this.t > 1.3) this.begin();
  }
  s_rise(dt) { this.y = Math.min(THRONE, this.y + 130 * dt); if (this.y >= THRONE) this.go('throne'); }
  s_throne(dt, d) {
    const a = Math.abs(d), way = a > 180 ? 1 : a < 120 ? -1 : 0; this.x += (Math.sign(d) || 1) * way * 48 * dt;
    this.y = THRONE + Math.sin(this.age * 2.4) * 5;
    this.pigT -= dt; this.bombT -= dt;
    if (this.pigT <= 0 && this.pigs.length < 3) { this.piggy(); this.pigT = 2.3; }
    if (this.bombT <= 0) { this.bomb(this.w.p.x); this.bombT = 3; }
  }
  s_fall(dt) { this.vy -= 1100 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.slam(false); this.dizzy(this.cap || 2); } }
  s_rev(dt, d) { if (this.t > .75) { this.way = Math.sign(d) || 1; this.go('spin'); this.emit('spin'); } }
  s_spin(dt) { this.face = this.way; this.x += this.way * 170 * dt; if (this.t > 3.1) this.go('pant'); }
  s_pant() { if (this.t > 1) { if (this.rnd() < .5) this.piggy(); this.go('crouch'); } }
  s_beaten(dt) {                                       // the air goes out of him
    if (this.t < 1.4) { if (Math.floor(this.t * 8) !== Math.floor((this.t - dt) * 8)) this.emit('puff', this.x, this.y + 30); return; }
    const t = this.t - 1.4; if (t - dt <= 0) this.emit('pfft');
    this.x += Math.cos(t * 5.5) * 330 * dt; this.y += (60 + t * 110 + Math.sin(t * 9) * 120) * dt; this.scale = Math.max(.15, 1 - t / 3); this.face = Math.cos(t * 5.5) < 0 ? -1 : 1;
    if (t > 2.8) this.go('gone');
  }
  s_gone(dt, d, p) { if (p.ground && p.state === 'play') { p.state = 'won'; p.t = 0; p.vx = 0; this.emit('win', p.x, p.y); } }

  slam(waves) {
    this.squash = .45; this.emit('slam', this.x, this.y);
    if (waves) for (const dir of [-1, 1]) this.waves.push({ x: this.x + dir * 24, dir, t: 0 });
  }
  hurtHim() {
    this.hp--; this.hit = .3; this.squash = .35; this.emit('bonk', this.x, this.y + 36);
    if (this.hp <= 0) { this.clear(); this.w.p.inv = 99; this.go('beaten'); this.emit('beaten', this.x, this.y + 30); return true; }
    if (this.hp <= BOSS_HP - 3 * this.phase) { this.phase++; this.clear(); this.go('mad'); this.emit('mad'); return true; }
    return false;
  }
  clear() {
    for (const g of [...this.pigs, ...this.bombs, ...this.waves]) this.emit('poof', g.x, (g.y || 0) + 12);
    this.pigs = []; this.bombs = []; this.waves = []; this.shots = []; this.gifts = this.gifts.filter(g => g.kind === 'heart');
  }

  // --- piggies, bombs, waves ----------------------------------------------
  piggy() {
    const side = this.rnd() < .5 ? -1 : 1;
    this.pigs.push({ x: mod(this.w.p.x + side * (170 + this.rnd() * 60), CIRC), y: 230, vy: 0, st: 'drop', t: 0, dir: -side, age: 0 }); this.emit('oink', this.w.p.x + side * 180, 90);
  }
  bomb(x) { const g = this.w.p.ground; this.bombs.push({ sx: this.x, sy: this.y + 40, tx: mod(x, CIRC), ty: g ? g.y : 0, x: this.x, y: this.y + 40, t: 0 }); this.emit('lob'); }
  court(dt, p) {
    const w = this.w;
    for (const o of this.waves) {
      o.t += dt; o.x = mod(o.x + o.dir * 178 * dt, CIRC);
      if (Math.abs(wrapD(p.x, o.x)) < 15 && p.y < 17) w.hurt(o.x);
    }
    this.waves = this.waves.filter(o => o.t < 2.5);
    for (const g of this.pigs) {
      g.t += dt; g.age += dt; const d = wrapD(p.x, g.x);
      if (g.st === 'drop') { g.vy -= 700 * dt; g.y += g.vy * dt; if (g.y <= 0) { g.y = 0; g.st = 'trot'; g.t = 0; } }
      else if (g.st === 'trot') { g.dir = Math.sign(d) || g.dir; g.x += g.dir * 62 * dt; if (Math.abs(d) < 125 && g.t > .5) { g.st = 'snort'; g.t = 0; this.emit('snort', g.x, 20); } }
      else if (g.st === 'snort') { g.dir = Math.sign(d) || g.dir; if (g.t > .5) { g.st = 'dash'; g.t = 0; } }
      else { g.x += g.dir * 200 * dt; if (g.t > .9) { g.st = 'trot'; g.t = 0; } }
      g.x = mod(g.x, CIRC);
      if (Math.abs(wrapD(p.x, g.x)) < 20 && p.y < g.y + 22 && p.y + 42 > g.y) w.hurt(g.x);
      if (g.age > 16) this.emit('poof', g.x, 14);
    }
    this.pigs = this.pigs.filter(g => g.age <= 16);
    for (const b of this.bombs) {
      b.t += dt; const q = Math.min(1, b.t / 1.25); b.x = mod(b.sx + wrapD(b.tx, b.sx) * q, CIRC); b.y = b.sy + (b.ty - b.sy) * q + 4 * 60 * q * (1 - q);
      if (q >= 1) { b.done = true; this.emit('plop', b.tx, b.ty); if (Math.abs(wrapD(p.x, b.tx)) < 29 && Math.abs(p.y - b.ty) < 28) w.hurt(b.tx); }
    }
    this.bombs = this.bombs.filter(b => !b.done);
    for (const s of this.shots) {                     // on their way back to the sender
      s.t += dt; const q = Math.min(1, s.t / FLY); s.x = mod(s.sx + wrapD(this.x, s.sx) * q, CIRC); s.y = s.sy + (this.y + 26 - s.sy) * q + 4 * 34 * q * (1 - q);
      if (q >= 1) { s.done = true; this.bop(); }
    }
    this.shots = this.shots.filter(s => !s.done);
  }
  bop() {
    this.emit('poof', this.x, this.y + 30);
    if (this.st === 'throne' || this.st === 'rise') {
      this.hit = .3; this.squash = .3; this.emit('bop', this.x, this.y + 36);
      if (++this.bops >= 2) { this.cap = 2; this.vy = 120; this.go('fall'); }
    } else if (this.st === 'spin' || this.st === 'rev') { this.hit = .3; this.emit('bop', this.x, this.y + 36); this.go('pant'); }
  }

  // --- Dudu helps ----------------------------------------------------------
  helper(dt, p) {
    const u = this.dudu, side = -(Math.sign(wrapD(this.x, p.x)) || 1); u.throw += dt;
    u.x = mod(u.x + wrapD(p.x + side * 84, u.x) * Math.min(1, dt * 1.6), CIRC); u.y = 108 + Math.sin(this.age * 1.7) * 7; u.face = Math.sign(wrapD(p.x, u.x)) || 1;
    if (this.phase === 3 && !p.love && !this.gifts.some(g => g.kind === 'love') && HARMFUL.has(this.st)) { this.giftT -= dt; if (this.giftT <= 0) { this.gift('love'); this.giftT = 3.5; } }
    for (const g of this.gifts) {
      g.t += dt; if (g.y > 12) { g.y = Math.max(12, g.y - 62 * dt); g.x = mod(g.x + (Math.sin(g.t * 3) * 34 + (Math.sign(wrapD(p.x, g.x)) || 0) * 26) * dt, CIRC); }
      if (p.state === 'play' && Math.abs(wrapD(p.x, g.x)) < 27 && Math.abs(g.y + 8 - (p.y + 26)) < 40) {
        g.got = true;
        if (g.kind === 'love') { p.love = true; this.emit('love', g.x, g.y); } else { this.w.lives = Math.min(9, this.w.lives + 1); this.emit('heart', g.x, g.y); }
      }
    }
    this.gifts = this.gifts.filter(g => !g.got && g.t < 12);
  }
  gift(kind) { const u = this.dudu; u.throw = 0; this.gifts.push({ kind, x: u.x, y: u.y + 10, t: 0 }); this.emit('gift', u.x, u.y + 30); }

  // --- Bubu's hammer (called while it can hit) ------------------------------
  swing(p) {
    const reach = (x, y, far) => { const d = wrapD(x, p.x) * p.face, h = y - p.y; return d > -14 && d < far && h > -36 && h < 58; };
    for (const list of [this.pigs, this.bombs]) for (const g of list) if (!g.gone && reach(g.x, g.y, 62)) {
      g.gone = true; this.shots.push({ kind: list === this.pigs ? 'pig' : 'bomb', x: g.x, y: g.y, sx: g.x, sy: g.y, t: 0 }); this.emit(list === this.pigs ? 'squeal' : 'bonk', g.x, g.y + 16);
    }
    this.pigs = this.pigs.filter(g => !g.gone); this.bombs = this.bombs.filter(b => !b.gone);
    const d = wrapD(this.x, p.x) * p.face, h = this.y - p.y;
    if (p.atkHit.has(this) || d < -24 || d > 56 + HALF || h < -54 || h > 60) return;
    if (!HARMFUL.has(this.st) && this.st !== 'dizzy' && this.st !== 'pant') return;
    p.atkHit.add(this);
    if (p.love) {
      p.love = false; this.emit('lovehit', this.x, this.y + 30); this.giftT = 5;
      if (!this.hurtHim()) { this.cap = 1; if (this.y > 2) { this.vy = 0; this.go('fall'); } else this.dizzy(1); }
    } else if (this.st === 'dizzy') {
      if (this.left > 0) { this.left--; if (!this.hurtHim() && !this.left) this.t = Math.max(this.t, 2.5); }
    } else { this.emit('clang', this.x - p.face * HALF, p.y + 30); p.vx = -p.face * 230; if (p.ground) { p.vy = 120; p.ground = null; } }
  }
}
