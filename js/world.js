// The whole game simulation. No drawing and no sound in here: it only fills
// `events`, which main.js turns into particles and noises.
import { CIRC, PHYS as P, LIVES, MAX_LIVES, PESOS_PER_LIFE, STAR_BONUS } from './config.js';
import { TOWERS, mod, wrapD } from './levels.js';
import { Boss } from './boss.js';
export { wrapD };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
const ease = t => t * t * (3 - 2 * t);

export const ATTACK_TIME = 0.44, HIT_FROM = 0.13, HIT_TO = 0.3;

export class World {
  /** opt: gentle (slower sea, calmer boss), phase (where a boss fight starts) */
  constructor(index, lives = LIVES, { gentle = false, phase = 1 } = {}) {
    this.gentle = gentle;
    this.index = index;
    this.lv = TOWERS[index]();
    this.height = this.lv.goal.y;
    this.time = 0; this.elapsed = 0; this.events = [];
    this.lives = lives; this.coins = 0; this.stars = [false, false, false];
    this.waterOn = false; this.water = -90; this.waterWait = this.lv.delay; this.frozen = 0;
    this.check = this.lv.checks[0];
    let s = 0;
    for (const i of this.lv.items) if (i.kind === 'star') i.id = s++;
    for (const f of this.lv.foes) { f.homeX = f.x; f.homeHp = f.hp; f.dir = 1; f.t = (f.x * 7 % 100) / 50; }
    this.resetActors();
    this.p = { h: 0 };
    this.spawn();
    if (this.lv.arena) this.boss = new Boss(this, phase);
  }
  get allStars() { return this.stars.every(Boolean); }
  /** What this climb pays at the exit. */
  get pesos() { return this.coins * (this.allStars ? STAR_BONUS : 1); }
  emit(type, x = this.p.x, y = this.p.y, n) { this.events.push({ type, x, y, n }); }

  /** Everything needed to carry on later from the last checkpoint. */
  snapshot() {
    const at = (list, f) => list.flatMap((o, i) => (f(o) ? [i] : []));
    return { level: this.index, check: this.lv.checks.indexOf(this.check), lives: this.lives, coins: this.coins, stars: [...this.stars], time: this.elapsed, got: at(this.lv.items, i => i.got), paid: at(this.lv.foes, f => f.paid), up: Math.max(0, Math.min(1, this.check.y / this.height)) };
  }
  restore(r) {
    this.check = this.lv.checks[r.check] || this.lv.checks[0];
    for (const c of this.lv.checks) if (!c.start && c.y <= this.check.y) c.lit = true;
    this.lives = r.lives; this.coins = r.coins; this.stars = [...r.stars]; this.elapsed = r.time;
    for (const i of r.got) if (this.lv.items[i]) this.lv.items[i].got = true;
    for (const i of r.paid) if (this.lv.foes[i]) this.lv.foes[i].paid = true;
    if (this.check !== this.lv.checks[0]) { this.waterOn = true; this.water = this.check.y - 170; this.waterWait = 4; }
    this.spawn();
  }

  spawn() {
    this.p = { x: mod(this.check.x, CIRC), y: this.check.y, vx: 0, vy: 0, face: 1, ground: null, coyote: 0, buffer: 0,
      atk: -1, atkHit: null, inv: 1.2, stun: 0, hurt: 0, landed: 9, idle: 0, state: 'play', t: 0, shield: false, love: false, hidden: false, walk: 0 };
  }
  resetActors() {
    for (const p of this.lv.plats) {
      p.dx = p.dy = 0; p.crumble = 0; p.gone = 0;
      if (p.kind === 'lift') { p.y = p.y0; p.go = 0; p.empty = 0; }
    }
    for (const s of this.lv.springs) s.t = 9;
    for (const f of this.lv.foes) { f.x = f.homeX; f.hp = f.homeHp; f.dead = false; f.stun = 0; f.hit = 0; f.kick = 0; }
  }

  // --- interaction ---------------------------------------------------------
  /** What the Up button would do right now (also drives the hint bubble). */
  action() {
    const p = this.p;
    if (p.state !== 'play' || !p.ground) return null;
    const near = d => Math.abs(wrapD(d.x, p.x)) < 20 && Math.abs(d.y - p.y) < 6;
    if (near(this.lv.goal)) return { type: 'exit' };
    const door = this.lv.doors.find(near);
    if (door) return { type: 'door', door };
    const g = p.ground;
    if (g.kind === 'lift' && !g.go && g.y < g.y1 - 1) return { type: 'lift', lift: g };
    return null;
  }

  hurt(from, ko) {
    const p = this.p;
    if (p.inv > 0 || p.state !== 'play') return;
    if (p.shield) { p.shield = false; p.inv = 1.4; p.vy = 230; p.ground = null; this.emit('pop', p.x, p.y + 28); return; }
    this.lives--; p.hurt = 0.55; p.atk = -1;
    const away = Math.sign(wrapD(p.x, from)) || -p.face;
    if (ko || this.lives <= 0) return this.die('ko', away);
    this.emit('hurt', p.x, p.y + 28);
    p.vx = away * 190; p.vy = 250; p.ground = null; p.stun = 0.32; p.inv = 2;
  }
  die(how, away = 0) {
    const p = this.p;
    p.state = 'dead'; p.t = 0; p.vx = away * 60; p.vy = how === 'ko' ? 330 : 0; p.how = how; p.ground = null; p.atk = -1;
    this.emit(how, p.x, p.y + 20);
  }

  // --- smooth motion -------------------------------------------------------
  // Physics runs at a fixed 120 steps a second. For drawing, everything that
  // moves is placed between its last two steps, then put back.
  movers() { const b = this.boss; return [this.p, ...this.lv.foes, ...this.lv.plats.filter(o => o.kind === 'cloud' || o.kind === 'lift'), ...(b ? [b, b.dudu, ...b.pigs, ...b.waves, ...b.bombs, ...b.shots, ...b.gifts] : [])]; }
  blend(k) {
    this.kept = [];
    for (const o of this.movers()) {
      if (o.px === undefined) continue;
      const dx = wrapD(o.x, o.px), dy = o.y - o.py; if (Math.abs(dx) > 12 || Math.abs(dy) > 12) continue;    // a jump cut, not a move
      this.kept.push([o, o.x, o.y, o.h]); o.x -= dx * (1 - k); o.y -= dy * (1 - k); if (o.ph !== undefined) o.h -= (o.h - o.ph) * (1 - k);
    }
  }
  unblend() { for (const [o, x, y, h] of this.kept) { o.x = x; o.y = y; if (o.ph !== undefined) o.h = h; } }

  // --- main step -----------------------------------------------------------
  step(inp) {
    const dt = P.step, p = this.p;
    for (const o of this.movers()) { o.px = o.x; o.py = o.y; if (o.h !== undefined && o !== p) o.ph = o.h; }
    this.time += dt; if (p.state !== 'won') this.elapsed += dt;     // the player's clock stops at the door
    this.moveActors(dt);
    if (p.state !== 'won') { if (this.boss) this.boss.step(dt); else this.moveWater(dt); }
    p.t += dt;
    for (const k of ['inv', 'stun', 'hurt']) p[k] = Math.max(0, p[k] - dt);
    p.landed += dt;
    if (p.state === 'play') this.stepPlay(inp, dt);
    else if (p.state === 'door') this.stepDoor();
    else if (p.state === 'dead') this.stepDead(dt);
    p.x = mod(p.x, CIRC);
  }

  moveActors(dt) {
    const p = this.p;
    for (const o of this.lv.plats) {
      o.dx = o.dy = 0;
      if (o.kind === 'cloud') {
        const nx = o.x0 + o.range * (.5 - .5 * Math.cos(this.time * Math.PI / o.time));
        o.dx = nx - o.x; o.x = nx;
      } else if (o.kind === 'lift') {
        const riding = p.ground === o;
        o.empty = riding ? 0 : o.empty + dt;
        if (!o.go && o.y > o.y0 && o.empty > 2) o.go = -1;
        if (o.go) {
          const y = clamp(o.y + o.go * 125 * dt, o.y0, o.y1);
          o.dy = y - o.y; o.y = y;
          if (y === o.y0 || y === o.y1) { o.go = 0; if (riding) this.emit('clunk', o.x, y); }
        }
      } else if (o.kind === 'crumble') {
        if (o.gone > 0) { o.gone -= dt; if (o.gone <= 0) { o.crumble = 0; o.gone = 0; } }
        else if (o.crumble > 0) { o.crumble += dt; if (o.crumble > .75) { o.gone = 3.2; this.emit('crumble', o.x, o.y, o.w); } }
      }
    }
    for (const s of this.lv.springs) s.t += dt;
    for (const f of this.lv.foes) {
      if (f.dead) continue;
      f.t += dt; f.hit = Math.max(0, f.hit - dt); f.stun = Math.max(0, f.stun - dt);
      if (f.kind !== 'ball' && f.stun) { f.x = clampAround(f.x + f.kick * dt, f); continue; }
      if (f.kind === 'ball') {
        if (f.stun) { f.h = Math.max(0, (f.h || 0) - 220 * dt); f.t -= dt; continue; }
        const q = f.t % 1; f.h = f.hop * 4 * q * (1 - q);
        if (q < dt && Math.abs(wrapD(f.x, p.x)) < 220 && Math.abs(f.y - p.y) < 160) this.emit('boing', f.x, f.y);
      }
      f.x += f.dir * f.speed * dt;
      if (f.kind === 'bat') f.h = Math.sin(f.t * 2.4) * 14;
      if (f.range) {
        const d = wrapD(f.x, f.cx);
        if (Math.abs(d) > f.range) { f.dir = -Math.sign(d); f.x = f.cx + clamp(d, -f.range, f.range); }
      }
      f.x = mod(f.x, CIRC);
    }
  }

  moveWater(dt) {
    if (this.frozen > 0) { this.frozen -= dt; return; }
    if (this.waterWait > 0) {
      this.waterWait -= dt * (this.gentle ? .6 : 1);
      if (this.waterWait <= 0 && !this.waterOn) { this.waterOn = true; this.emit('flood'); }
      return;
    }
    const gap = this.p.y - this.water;            // it hurries when Bubu is far ahead
    const boost = clamp(1 + (gap - 300) / 70, 1, 5);
    this.water = Math.min(this.water + this.lv.water * (this.gentle ? .6 : 1) * boost * dt, this.height - 60);
  }

  stepPlay(inp, dt) {
    const p = this.p, stunned = p.stun > 0;
    const ax = stunned ? 0 : inp.x;
    if (ax && p.atk < 0) p.face = Math.sign(ax);
    p.idle = ax || p.atk >= 0 || !p.ground ? 0 : p.idle + dt;

    // Up: use whatever is here, otherwise it is a second jump button.
    let jump = inp.jumpPressed;
    if (inp.upPressed && !stunned) {
      const a = this.action();
      if (a?.type === 'exit') { p.state = 'won'; p.t = 0; p.x = this.lv.goal.x; p.vx = 0; this.emit('win'); return; }
      if (a?.type === 'door') { this.enter(a.door); return; }
      if (a?.type === 'lift') { a.lift.go = 1; this.emit('lift'); }
      else jump = true;
    }
    if (inp.downPressed && p.ground?.kind === 'lift' && !p.ground.go && p.ground.y > p.ground.y0) { p.ground.go = -1; this.emit('lift'); }
    if (inp.attackPressed && p.atk < 0 && !stunned) { p.atk = 0; p.thump = false; p.atkHit = new Set(); this.emit('swing'); }

    // running
    const g = p.ground, ice = g?.kind === 'ice';
    const slow = p.atk >= 0 && g ? .45 : 1;
    const rate = g ? (ice ? (ax ? P.iceAccel : P.iceFriction) : (ax ? P.accel : P.friction)) : (ax ? P.airAccel : 420);
    if (!stunned) p.vx = toward(p.vx, ax * P.run * slow, rate * dt);
    const belt = g?.kind === 'beltR' ? 62 : g?.kind === 'beltL' ? -62 : 0;

    // jumping
    p.buffer = jump ? P.buffer : p.buffer - dt;
    p.coyote = g ? P.coyote : p.coyote - dt;
    if (p.buffer > 0 && p.coyote > 0 && !stunned) {
      p.vy = P.jump; p.buffer = p.coyote = 0; p.ground = null; p.held = true;
      p.vx += belt * .6; this.emit('jump');
    }
    if (p.held && !inp.jump && p.vy > 0) { p.vy *= P.cut; p.held = false; }
    if (p.vy <= 0) p.held = false;

    this.moveX((p.vx + (p.ground ? belt : 0)) * dt + (p.ground ? p.ground.dx : 0));
    this.moveY(dt);
    if (p.atk >= 0) this.stepAttack(dt);
    this.touch();

    if (p.state === 'play' && p.y < this.water - 14) {
      if (p.shield) { p.shield = false; p.vy = 640; p.ground = null; p.inv = 1.5; p.y = this.water; this.emit('pop'); this.emit('splash', p.x, this.water); }
      else { this.lives--; p.hurt = .5; this.die('splash'); }
    }
  }

  moveX(d) {
    const p = this.p;
    p.x += d;
    for (const w of this.lv.walls) {
      const o = wrapD(p.x, w.x), lim = w.w / 2 + P.halfW;
      if (Math.abs(o) < lim && p.y < w.y + w.h - 2 && p.y + P.height > w.y + 1) {
        p.x = w.x + (Math.sign(o) || 1) * lim; p.vx = 0;
      }
    }
  }

  moveY(dt) {
    const p = this.p;
    if (p.ground) {                       // still standing on it?
      const g = p.ground, w = g.w >= CIRC ? 1e9 : g.w / 2 + P.footW;
      if (g.gone || Math.abs(wrapD(p.x, g.x)) > w) p.ground = null;
      else { p.y = g.y + (g.h || 0); p.vy = 0; return; }
    }
    p.vy = Math.max(-P.maxFall, p.vy - P.gravity * (p.vy < 0 ? P.fall : 1) * dt);
    const y0 = p.y; p.y += p.vy * dt;
    if (p.vy > 0) return this.bumpHead();
    let best = null, top = -1e9;
    const tryTop = (o, y, dy) => {
      const w = o.w >= CIRC ? 1e9 : o.w / 2 + P.footW;
      if (y0 >= y - dy - .5 && p.y <= y && y > top && Math.abs(wrapD(p.x, o.x)) < w) { best = o; top = y; }
    };
    for (const o of this.lv.plats) if (!o.gone) tryTop(o, o.y, Math.max(0, o.dy));
    for (const o of this.lv.walls) tryTop(o, o.y + o.h, 0);
    if (!best) return;
    if (p.vy < -160) { p.landed = 0; this.emit('land'); }
    p.y = top; p.vy = 0; p.ground = best;
    if (best.kind === 'crumble' && !best.crumble) { best.crumble = .001; this.emit('crack', best.x, best.y); }
    for (const s of this.lv.springs)
      if (Math.abs(s.y - p.y) < 4 && Math.abs(wrapD(s.x, p.x)) < 21) {
        s.t = 0; p.vy = P.spring; p.ground = null; p.held = false; p.coyote = 0; this.emit('spring', s.x, s.y + 14);
      }
  }
  bumpHead() {
    const p = this.p;
    for (const w of this.lv.walls)
      if (w.y > 0 && Math.abs(wrapD(p.x, w.x)) < w.w / 2 + P.halfW - 2 && p.y + P.height > w.y && p.y < w.y) { p.y = w.y - P.height; p.vy = 0; }
  }

  stepAttack(dt) {
    const p = this.p; p.atk += dt;
    if (p.atk > HIT_FROM && !p.thump) { p.thump = true; if (p.ground) this.emit('thump', p.x + p.face * 34, p.y); }
    if (this.boss && p.atk > HIT_FROM && p.atk < HIT_TO) this.boss.swing(p);
    if (p.atk > HIT_FROM && p.atk < HIT_TO) for (const f of this.lv.foes) {
      if (f.dead || p.atkHit.has(f)) continue;
      const d = wrapD(f.x, p.x) * p.face, y = f.y + (f.h || 0) - p.y;
      if (d < -10 || d > 60 || y < -34 || y > 56) continue;
      p.atkHit.add(f); f.hit = .2;
      if (!p.ground) p.vy = Math.max(p.vy, 260);        // little bounce in mid-air
      if (f.kind === 'ball') { f.stun = 3; this.emit('dizzy', f.x, f.y + f.h + 18); continue; }
      f.hp--; f.stun = .45; f.kick = p.face * 120; this.emit('bonk', f.x, f.y + (f.h || 0) + 16);
      if (f.hp <= 0) { f.dead = true; this.emit('poof', f.x, f.y + (f.h || 0) + 16); if (f.worth && !f.paid) { f.paid = true; this.addCoins(f.worth, f.x, f.y + (f.h || 0) + 30); } }
    }
    if (p.atk > ATTACK_TIME) { p.atk = -1; p.thump = false; }
  }

  addCoins(n, x = this.p.x, y = this.p.y + 40) {
    this.emit('pesos', x, y, n);
    const before = Math.floor(this.coins / PESOS_PER_LIFE);
    this.coins += n;
    if (Math.floor(this.coins / PESOS_PER_LIFE) > before) { this.lives = Math.min(MAX_LIVES, this.lives + 1); this.emit('life', this.p.x, this.p.y + 40); }
  }

  touch() {
    const p = this.p, lv = this.lv, mid = p.y + 26;
    for (const i of lv.items) {
      if (i.got || Math.abs(wrapD(i.x, p.x)) > 24 || Math.abs(i.y - mid) > 34) continue;
      i.got = true; this.emit(i.kind, i.x, i.y, i.value);
      if (i.kind === 'coin') this.addCoins(i.value, i.x, i.y + 12);
      if (i.kind === 'heart') this.lives = Math.min(MAX_LIVES, this.lives + 1);
      if (i.kind === 'star') { this.stars[i.id] = true; if (this.allStars) this.emit('double'); }
      if (i.kind === 'shield') p.shield = true;
      if (i.kind === 'snow') this.frozen = 9;
    }
    for (const c of lv.checks)
      if (!c.start && c !== this.check && c.y > this.check.y && p.ground && Math.abs(c.y - p.y) < 5 && Math.abs(wrapD(c.x, p.x)) < 26) {
        this.check = c; c.lit = true; this.emit('check', c.x, c.y + 26);
      }
    for (const f of lv.foes) {
      if (f.dead || f.stun) continue;
      const r = f.kind === 'ball' ? 13 : 12, y = f.y + (f.h || 0) + (f.kind === 'ball' ? 18 : 14);
      if (Math.abs(wrapD(f.x, p.x)) < r + P.halfW - 2 && y + r - 2 > p.y && y - r + 3 < p.y + P.height) { this.hurt(f.x, f.kind === 'ball'); break; }
    }
  }

  // --- doors & defeats -----------------------------------------------------
  enter(d) {
    const p = this.p;
    Object.assign(p, { state: 'door', t: 0, from: { x: p.x, y: p.y }, a: d, b: d.to, vx: 0, vy: 0, atk: -1, ground: null });
    this.emit('door');
  }
  stepDoor() {
    const p = this.p, IN = .35, GO = 1, OUT = .35;
    if (p.t < IN) { p.x = p.from.x + wrapD(p.a.x, p.from.x) * (p.t / IN); p.walk = p.t / IN; }
    else if (p.t < IN + GO) {
      const k = ease((p.t - IN) / GO); p.hidden = true;
      p.x = p.a.x + mod(p.b.x - p.a.x, CIRC) * k; p.y = p.a.y + (p.b.y - p.a.y) * k;
    } else {
      if (p.hidden) { p.hidden = false; this.emit('door'); }
      p.x = p.b.x; p.y = p.b.y; p.walk = 1 - (p.t - IN - GO) / OUT;
      if (p.t >= IN + GO + OUT) { p.state = 'play'; p.walk = 0; p.inv = Math.max(p.inv, .8); }
    }
  }
  stepDead(dt) {
    const p = this.p;
    if (p.how === 'ko') { p.vy -= P.gravity * .8 * dt; p.y += p.vy * dt; p.x += p.vx * dt; }
    else p.y = this.water - 14 - p.t * 30;
    if (p.t < 1.25) return;
    if (this.lives <= 0) { if (p.state !== 'over') { p.state = 'over'; this.emit('over'); } return; }
    this.water = Math.min(this.water, this.check.y - 170);
    this.waterWait = Math.max(this.waterWait, 3); this.frozen = 0;
    this.resetActors(); this.spawn(); this.emit('respawn');
  }
}
function clampAround(x, f) { return f.range ? f.cx + clamp(wrapD(x, f.cx), -f.range, f.range) : mod(x, CIRC); }
