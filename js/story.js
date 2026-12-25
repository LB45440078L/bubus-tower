// Little plays acted out inside the game world. A scene is an async function
// that moves actors and makes them talk; skipping it simply stops it.
// The words live in config.js (STORY), in the order they are spoken.
import { STORY } from './config.js';
import { wrapD } from './levels.js';

const SKIP = Symbol('skip'), ease = k => k * k * (3 - 2 * k);
const PINK = [1, .45, .6], ROSE = [1, .62, .78], WHITE = [1, 1, 1], DARK = [.3, .2, .45], GOLD = [1, .84, .4];

export class Cine {
  /** g: { view, ui, audio, world(i) builds and shows a world } */
  constructor(g) { Object.assign(this, g); this.on = false; }
  play(name, done) {
    this.on = true; this.tasks = []; this.line = null; this.last = 0; this.words = STORY[name].slice(); this.cast = this.view.cast = [];
    const end = skipped => { if (!this.on) return; this.on = false; this.tasks = []; this.line = null; this.ui.talk(null); this.view.irisTo = 1; this.view.shake = 0; if (skipped) this.view.cast = []; done(skipped); };
    SCENES[name](this).then(() => end(false), e => { if (e !== SKIP) console.error(e); end(true); });
  }
  skip() { if (!this.on) return; const t = this.tasks; this.tasks = []; const l = this.line; this.line = null; if (l) l.no(SKIP); for (const x of t) x.no(SKIP); }
  /** Finish the line that is being written, or go to the next one. */
  next() { const l = this.line; if (!l || l.age < .12) return; if (l.n < l.text.length) { l.n = l.text.length; this.ui.typed(l.n); } else { this.line = null; this.ui.talk(null); this.audio.play('ui'); l.ok(); } }
  tick(dt) {
    for (const t of [...this.tasks]) { t.k = Math.min(1, t.k + dt / t.sec); t.fn?.(ease(t.k), dt); if (t.k >= 1) { this.tasks.splice(this.tasks.indexOf(t), 1); t.ok(); } }
    const l = this.line; if (!l) return; l.age += dt;
    if (l.n < l.text.length) { l.n = Math.min(l.text.length, l.n + dt * (l.who === 'shadow' || l.who === 'king' ? 34 : 42)); const n = Math.floor(l.n); this.ui.typed(n); if (n >= this.last + 3) { this.last = n; if (l.text[n - 1] !== ' ') this.audio.play('blip', { bubu: 3, dudu: 2, king: 0, shadow: 0 }[l.who] ?? 1); } if (l.n >= l.text.length) this.ui.typed(l.text.length); }
  }
  // --- what a scene can do -------------------------------------------------
  wait(sec, fn) { return new Promise((ok, no) => this.tasks.push({ sec, k: 0, fn, ok, no })); }
  /** The next line of the script; a line is [speaker, text]. */
  say() { const [who, text] = this.words.shift(); return new Promise((ok, no) => { this.line = { who, text, n: 0, age: 0, ok, no }; this.last = 0; this.ui.talk(who, text); }); }
  actor(who, x, y, face = 1, o = {}) { const a = { who, x, y, face, anim: 'idle', fps: 7, scale: 1, ...o }; this.cast.push(a); return a; }
  async move(a, x, y, sec, anim) {
    const x0 = a.x, y0 = a.y, was = a.anim; if (anim) { a.anim = anim; a.fps = anim === 'run' ? 15 : 9; } if (Math.abs(x - x0) > 6) a.face = Math.sign(x - x0);
    await this.wait(sec, k => { a.x = x0 + (x - x0) * k; a.y = y0 + (y - y0) * k; }); if (anim) { a.anim = was; a.fps = 7; }
  }
  /** Close the heart, change the place, open it again. */
  async place(i, x, y, open = true) {
    if (this.view.w && open) { this.view.wipe(false, true); await this.wait(.45); }
    this.w = this.world(i); this.cast = this.view.cast = []; const p = this.w.p; p.hidden = true; if (x !== undefined) { p.x = x; p.y = y; p.ground = null; } this.view.snap(); this.view.wipe(true, true); return p;
  }
  hearts(x, y, n = 8) { this.view.burst(x, y, n, [PINK, ROSE], { heart: 1, speed: 70, up: 30, g: 30, life: 1.5, spread: 26 }); }
  love(sec, x, y) { return this.wait(sec, (k, dt) => { if (Math.random() < dt * 9) this.view.part(x + (Math.random() - .5) * 70, y + 20 + Math.random() * 40, { vy: 34, vx: (Math.random() - .5) * 20, life: 1.7, size: 7, heart: 1, col: Math.random() < .5 ? PINK : ROSE }); }); }
  smoke(x, y) { this.view.burst(x, y, 22, [DARK, [.55, .75, .4]], { speed: 120, up: 20, g: 40, size: 5, life: .8 }); }
}

const SCENES = {
  // how it all began
  async intro(c) {
    c.audio.song('title'); await c.place(0, 60, 0);
    const bubu = c.actor('bubu', 36, 0, 1), dudu = c.actor('dudu', 84, 0, -1);
    await c.wait(.9); await c.say(); c.hearts(60, 50); await c.say();
    bubu.face = dudu.face = 1; await c.say(); bubu.anim = 'jump'; bubu.fps = 9; await c.say(); bubu.anim = 'idle'; bubu.fps = 7;
    dudu.face = -1; c.love(5, 60, 30).catch(() => {}); await c.say();
    // something is coming
    c.audio.song('boss'); c.audio.play('rumble'); c.view.shake = 14; c.night(1); await c.wait(.8);
    const king = c.actor('king', 170, 250, -1, { frame: 6, bob: 1 }); c.audio.play('leap'); await c.move(king, 134, 84, 1.1); king.face = -1;
    dudu.face = 1; c.view.shake = 6; await c.say(); await c.say();
    await c.move(king, 88, 44, .35); c.audio.play('slam'); c.smoke(86, 40); c.view.shake = 12; dudu.anim = 'jump'; dudu.fps = 14; bubu.face = 1;
    const up = c.wait(2.6, k => { king.x = 88 + k * 60; king.y = 44 + k * 300; dudu.x = 84 + k * 60; dudu.y = Math.max(0, king.y - 44); }); up.catch(() => {});
    await c.wait(.35); await c.say(); await c.move(bubu, 96, 0, .4, 'run'); bubu.anim = 'jump'; await c.say(); bubu.anim = 'idle';
    // far above the clouds
    c.audio.song('title'); await c.place(4); const g = c.w.lv.goal; c.w.p.x = g.x - 40; c.w.p.y = g.y; c.view.snap();
    await c.wait(.8); await c.say(); await c.say();
    await c.place(0, 60, 0); const b = c.actor('bubu', 60, 0, 1); await c.wait(.8); b.anim = 'attack'; b.fps = 12; c.audio.play('star'); await c.say();
  },

  // at the top of the fifth tower
  async reunion(c) {
    const w = c.w = c.view.w, g = w.lv.goal; w.p.hidden = true; w.lv.bear = false;
    const bubu = c.actor('bubu', g.x, g.y, -1), dudu = c.actor('dudu', g.x - 62, g.y, 1);
    c.audio.song('ending'); await c.wait(.5); await c.say(); dudu.anim = 'jump'; dudu.fps = 10; await c.say(); dudu.anim = 'idle'; dudu.fps = 7; await c.say();
    c.move(dudu, g.x - 48, g.y, .5, 'run').catch(() => {}); await c.move(bubu, g.x - 14, g.y, .5, 'run'); dudu.face = 1; bubu.face = -1; c.audio.play('heart'); c.hearts(g.x - 31, g.y + 50, 18); c.view.shake = 3;
    c.love(60, g.x - 31, g.y + 10).catch(() => {}); await c.wait(.7); await c.say();
    dudu.anim = 'jump'; dudu.fps = 7; c.audio.play('double'); c.hearts(g.x - 31, g.y + 60, 26); await c.say(); dudu.anim = 'idle'; await c.say(); c.hearts(g.x - 31, g.y + 60, 14); await c.wait(.5);
  },

  // the creature shows itself
  async challenge(c) {
    const w = c.w = c.view.w, g = w.lv.goal; w.p.hidden = true; w.lv.bear = false;
    c.cast = c.view.cast = []; const bubu = c.actor('bubu', g.x - 14, g.y, 1), dudu = c.actor('dudu', g.x - 52, g.y, 1);
    c.audio.song('boss'); c.view.shake = 12; c.audio.play('rumble'); await c.wait(.7);
    const king = c.actor('king', g.x + 130, g.y + 190, -1, { frame: 6, bob: 1 }); c.audio.play('leap'); await c.move(king, g.x + 74, g.y + 46, 1); king.face = -1; await c.say();
    king.bob = 0; await c.move(king, g.x + 70, g.y, .25); king.face = -1; king.frame = 7; c.view.shake = 10; c.audio.play('slam'); c.smoke(king.x, g.y + 26); await c.wait(.5); king.frame = 0; await c.say(); king.frame = 7; await c.say();
    dudu.anim = 'jump'; await c.say(); dudu.anim = 'idle'; king.frame = 4; await c.say(); king.frame = 7; c.audio.play('leap'); await c.move(king, g.x + 120, g.y + 320, 1.1); king.off = true;
    dudu.face = 1; bubu.face = -1; await c.say();
  },

  // after the fight
  async victory(c) {
    const w = c.w = c.view.w, p = w.p, x = p.x; p.hidden = true; w.boss.off = true; c.view.crown = false;
    const bubu = c.actor('bubu', x, p.y, -1), dudu = c.actor('dudu', w.boss.dudu.x, w.boss.dudu.y, 1), y = p.y; dudu.x = x + wrapD(dudu.x, x);
    c.audio.song('ending'); await c.move(dudu, x - 50, y, 1.1); dudu.face = 1; c.hearts(x - 25, y + 50, 10); dudu.anim = 'jump'; await c.say(); dudu.anim = 'idle';
    const crown = c.actor('crown', x - 70, y + 230, 1); c.audio.play('gift'); await c.wait(1.1, k => { crown.x = x - 70 + 70 * k; crown.y = y + 230 - 171 * k; }); crown.off = true; c.view.crown = true; c.audio.play('double'); c.view.burst(x, y + 66, 20, [GOLD, WHITE], { speed: 120 }); await c.say(); c.hearts(x - 25, y + 50, 14); await c.say();
  },

  // home, under the same moon
  async home(c) {
    c.audio.song('ending'); await c.place(0, 60, 0); c.actor('bubu', 78, 0, -1); c.actor('dudu', 42, 0, 1);
    c.love(90, 60, 10).catch(() => {}); await c.wait(1); await c.say(); await c.say(); await c.say(); c.audio.play('double'); c.hearts(60, 55, 26); await c.say(); await c.wait(.4);
  },
};
Cine.prototype.night = function (k) { this.view.gloom = k; };
