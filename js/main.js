import { PHYS, ROW, COIN_VALUES, LEVEL_PESOS, STAR_BONUS, MAX_LIVES } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';

const KEY = 'bubus-tower-v1';
// Progress lives in this browser only (localStorage). Whatever is read back is
// checked, so a damaged or older save can never stop the game from starting.
const int = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : or);
const three = a => [0, 1, 2].map(i => !!a?.[i]), ids = a => (Array.isArray(a) ? a.filter(Number.isInteger) : []);
function readSave() {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode or damaged: start fresh */ }
  d = d && typeof d === 'object' ? d : {};
  const s = { unlocked: int(d.unlocked, 0, 4, 0), best: {}, run: null, mute: !!d.mute, music: int(d.music, 0, 5, 4), sfx: int(d.sfx, 0, 5, 4) }, r = d.run;
  for (let i = 0; i < 5; i++) { const b = d.best?.[i]; if (b && Number.isFinite(b.time)) s.best[i] = { time: b.time, pesos: int(b.pesos, 0, LEVEL_PESOS * STAR_BONUS, 0), stars: three(b.stars) }; }
  if (r && Number.isInteger(r.level) && r.level >= 0 && r.level <= s.unlocked && r.lives > 0) s.run = { level: r.level, check: int(r.check, 0, 99, 0), lives: int(r.lives, 1, MAX_LIVES, 1), coins: int(r.coins, 0, LEVEL_PESOS, 0), stars: three(r.stars), time: Number.isFinite(r.time) ? r.time : 0, got: ids(r.got), paid: ids(r.paid), up: Number.isFinite(r.up) ? r.up : 0 };
  return s;
}
const save = readSave();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };

const audio = new Audio(save), ui = new UI(), input = new Input(() => audio.wake());
const view = new Renderer(document.querySelector('#game'));
let world, state = 'title', acc = 0, last = 0, level = 0, stop = 0, hint = 0, record = false;

const PINK = [1, .45, .6], GOLD = [1, .84, .4], WHITE = [1, 1, 1], MINT = [.55, .92, .75], SKY = [.7, .9, 1], LILAC = [.72, .58, .95];
const FX = {
  jump: e => { view.squash = -.16; view.burst(e.x, e.y + 2, 5, [WHITE], { speed: 40, up: 10, life: .3 }); },
  land: e => { view.squash = .2; view.burst(e.x, e.y + 2, 6, [WHITE], { speed: 60, up: 14, life: .3 }); },
  thump: e => { view.burst(e.x, e.y + 4, 8, [GOLD, WHITE], { speed: 90, up: 50, life: .35 }); view.shake = 3; },
  bonk: e => { view.burst(e.x, e.y, 12, [GOLD, WHITE, PINK], { speed: 150 }); view.shake = 5; stop = .05; },
  poof: e => view.burst(e.x, e.y, 18, [MINT, WHITE, LILAC], { speed: 130, size: 5 }),
  dizzy: e => { view.burst(e.x, e.y, 12, [GOLD], { speed: 130 }); view.shake = 5; stop = .05; },
  coin: e => view.burst(e.x, e.y, e.n >= 10 ? 14 : 6, e.n === 1 ? [WHITE, SKY] : [GOLD, WHITE], { speed: e.n >= 10 ? 120 : 70, life: .4 }),
  star: e => { view.burst(e.x, e.y, 26, [GOLD, WHITE], { speed: 170, life: .9, size: 4 }); ui.toast(world.allStars ? 'All 3 stars! Your pesos count double' : `Star ${world.stars.filter(Boolean).length} of 3`); },
  heart: e => { view.burst(e.x, e.y, 8, [PINK], { heart: 1, speed: 80, g: 60, life: 1 }); ui.toast('One more life'); },
  life: e => { view.burst(e.x, e.y, 8, [PINK], { heart: 1, speed: 80, g: 60, life: 1 }); ui.toast('Your pesos bought a life!'); },
  shield: e => { view.burst(e.x, e.y, 14, [SKY], {}); ui.toast('Bubble! It blocks one hit'); },
  snow: e => { view.burst(e.x, e.y, 20, [SKY, WHITE], { speed: 150 }); ui.toast('The sea is frozen'); },
  check: e => { view.burst(e.x, e.y, 10, [GOLD, PINK], { speed: 90, g: 80, life: .9 }); ui.toast('Checkpoint'); },
  spring: e => { view.squash = -.24; view.burst(e.x, e.y, 10, [PINK, WHITE], { speed: 90 }); },
  pesos: e => view.float(COIN_VALUES.indexOf(e.n), e.x, e.y),
  respawn: () => { view.snap(); view.wipe(true, false); },
  crack: e => view.burst(e.x, e.y - 14, 4, [LILAC], { speed: 30, up: 0, spread: 60 }),
  crumble: e => view.burst(e.x, e.y - 6, 18, [LILAC, WHITE], { speed: 50, up: 0, size: 5, spread: e.n }),
  hurt: e => { view.burst(e.x, e.y, 14, [PINK, WHITE], { speed: 140 }); view.shake = 8; stop = .08; },
  ko: e => { view.burst(e.x, e.y, 20, [PINK, GOLD], { speed: 180 }); view.shake = 12; stop = .1; },
  splash: e => { view.burst(e.x, world.water + 4, 34, [WHITE, SKY], { speed: 130, up: 170, size: 4, life: .9, spread: 34 }); view.shake = 6; },
  pop: e => view.burst(e.x, e.y + 10, 20, [SKY, WHITE], { speed: 160, g: 60 }),
  flood: () => ui.toast('The sea is rising!', 'warn'),
  win: e => view.burst(e.x, e.y + 40, 30, [PINK, GOLD, SKY], { speed: 200, life: 1.2, size: 4 }),
};

/** Remember the climb in progress, so closing the page loses nothing before the last checkpoint. */
const KEEP = new Set(['pesos', 'star', 'heart', 'shield', 'snow', 'check', 'hurt', 'ko', 'splash']);
function keepRun() { const r = world.snapshot(); save.run = r.lives > 0 && (r.coins || r.check || r.stars.some(Boolean)) ? r : null; store(); }

function start(i, mode = 'play', run = null) {
  level = i; world = new World(i); if (run) world.restore(run); else if (mode === 'play' && save.run) { save.run = null; store(); }
  view.setWorld(world); view.wipe(true, true); acc = 0; hint = 0; input.clear(); audio.song(mode === 'play' ? 't' + i : 'title'); audio.muffle(false); ui.last = {};
  state = mode; ui.playing(mode === 'play');
  if (mode === 'play') { ui.hide(); ui.banner(i); if (run?.check) hint = world.lv.hints.filter(h => h[0] * ROW <= world.p.y).length; }
}
/** Menus sit on top of a tower with Bubu strolling around it. */
function idleScene() { if (state !== 'title') { start(Math.min(save.unlocked, 4), 'title'); world.waterWait = 1e9; } }

function pause() { if (state === 'play' && world.p.state !== 'won' && world.p.state !== 'over') { keepRun(); state = 'pause'; ui.pause(save, world); ui.playing(false); audio.muffle(true); } }
function resume() { state = 'play'; audio.muffle(false); ui.hide(); ui.playing(true); input.clear(); }

/** Apply and remember volumes, redraw the mixer if it is on screen, keep the focus. */
function mixed(focus) {
  audio.levels(); store(); const m = document.querySelector('.mixer'); if (!m) return;
  m.outerHTML = ui.mixer(save); document.querySelector(focus)?.focus();
}
function setVol(k, v) { save[k] = Math.max(0, Math.min(5, v)); save.mute = false; mixed(`[data-vol=${k}]`); }

const DO = {
  title: () => { idleScene(); ui.title(save); }, select: () => { idleScene(); ui.select(save); }, start: () => start(0), carry: () => start(save.run.level, 'play', save.run), help: () => ui.help('title', input.touch), coins: () => ui.coins(),
  play: b => start(+b.dataset.i), next: () => start(level + 1), restart: () => start(level), resume,
  sound: () => ui.sound(save),
  mute: () => { save.mute = !save.mute; mixed('[data-do=mute]'); if (state === 'play') ui.toast(save.mute ? 'Sound off' : 'Sound on'); },
  vol: (b, e) => { const pip = e?.target.closest?.('[data-pip]'); setVol(b.dataset.vol, pip ? +pip.dataset.pip : save[b.dataset.vol] % 5 + 1); },
  ending: () => { audio.song('ending'); ui.ending(); },
};
document.querySelector('#menu').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); audio.play('ok'); DO[b.dataset.do](b, e); } });
document.querySelector('#menu').addEventListener('focusin', () => audio.play('ui'));
document.querySelector('#pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden) pause(); });
addEventListener('pagehide', pause);

function menuKeys() {
  const vol = document.activeElement?.dataset?.vol;
  if (vol) { const v = (input.take('right') ? 1 : 0) - (input.take('left') ? 1 : 0); if (v) { setVol(vol, save[vol] + v); return; } }
  const d = (input.take('right') || input.take('down') ? 1 : 0) - (input.take('left') || input.take('up') ? 1 : 0);
  const list = [...document.querySelectorAll('#menu button:not([disabled])')];
  if (d && list.length) list[(list.indexOf(document.activeElement) + d + list.length) % list.length].focus();
  if (input.pad.jump && input.take('jump')) document.activeElement?.click?.();
}

/** The moment Bubu reaches the door: saved at once, shown after the party. */
function won() {
  const b = save.best[level]; record = !b || world.elapsed < b.time;
  save.best[level] = { time: record ? world.elapsed : b.time, pesos: Math.max(world.pesos, b?.pesos || 0), stars: world.stars.map((s, i) => s || !!b?.stars?.[i]) };
  save.unlocked = Math.max(save.unlocked, Math.min(level + 1, 4)); save.run = null; store();
  audio.song(world.lv.final ? 'ending' : 'title');
}
function finish() {
  state = 'clear'; ui.playing(false); ui.clear(world, record, world.lv.final, k => audio.play(k));
}

function tick(dt) {
  input.poll();
  if (input.take('mute')) DO.mute();
  if (state === 'play') { if (input.take('pause')) { input.clear(); return pause(); } } else {
    if (input.take('pause')) { if (state === 'pause') return resume(); document.querySelector('#menu .panel [data-do=title]')?.click(); }
    menuKeys(); input.clear();
  }
  if (state === 'pause') return;
  if (stop > 0) { stop -= dt; return; }          // a tiny freeze makes hits feel solid
  acc = Math.min(acc + dt, .1);
  while (acc >= PHYS.step) {
    acc -= PHYS.step;
    world.step(state === 'play' ? input.step() : { x: state === 'title' ? .42 : 0 });
  }
  for (const e of world.events) { if (state !== 'title') { audio.play(e.type, e.n); FX[e.type]?.(e); } }
  if (state === 'play' && world.events.length) { if (world.events.some(e => e.type === 'win')) won(); else if (world.p.state !== 'won' && world.events.some(e => KEEP.has(e.type))) keepRun(); }
  world.events.length = 0;
  if (state === 'play') {
    const h = world.lv.hints[hint]; if (h && world.p.y >= h[0] * ROW && world.time > 3.4) { ui.toast(input.touch && h[2] || h[1]); hint++; }
    if (world.p.state === 'over') { state = 'over'; ui.playing(false); ui.over(world); audio.song('title'); }
    audio.danger(document.body.classList.contains('danger'));
    if (world.p.state === 'dead' && world.p.t > .85 && world.lives > 0 && view.irisTo) view.wipe(false, false);
    if (world.p.state === 'won' && world.p.t > 2.6) finish();
  }
  if (world.p.state === 'won' && Math.random() < dt * 3.2) {
    const c = [PINK, GOLD, SKY, MINT, LILAC], x = world.p.x + (Math.random() - .5) * 460, y = view.camY + 60 + Math.random() * 170;
    view.burst(x, y, 26, [c[Math.random() * 5 | 0], WHITE], { speed: 150, up: 20, g: 90, life: 1.3, heart: Math.random() < .3 ? 1 : 0 });
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  tick(dt);
  view.draw(state === 'pause' ? 0 : dt, state === 'clear' ? 84 : 0);
  if (state === 'play') ui.hud(world, world.action(), view, input.touch);
}
const fit = () => view.resize(innerWidth, innerHeight, devicePixelRatio || 1);

(async () => {
  try { await Promise.all([view.load(), ui.icons(), document.fonts.load('16px Jersey'), document.fonts.load('16px JerseyBig'), document.fonts.load('16px Peso', '₱')]); }
  catch (e) { document.querySelector('#menu').innerHTML = '<div class="panel slim"><h2>Could not load</h2><p>The game files did not arrive. Check the connection and reload the page.</p></div>'; throw e; }
  addEventListener('resize', fit); fit();
  state = ''; DO.title();
  window.bubu = { audio, get world() { return world; }, get state() { return state; }, view, start, save, input };
  requestAnimationFrame(frame);
})();
