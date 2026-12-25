// Proves every tower can be finished, using the real physics (no enemies):
// explores all standing spots reachable with a set of jumps, lifts and doors,
// then checks the exit, stars, items and checkpoints, and that a route beats the water.
import { World, wrapD } from '../js/world.js';
import { COLS, ROW, CELL, CIRC, PHYS as P } from '../js/config.js';

const only = new URLSearchParams(location.search).get('t');
const Q = 10, out = [];
const none = { x: 0 };

async function solve(n) {
  const began = performance.now();
  const w = new World(n), lv = w.lv, msgs = [];
  const all = { plats: lv.plats, items: lv.items, walls: lv.walls }, near = (l, y) => l.filter(o => o.y > y - 420 && o.y < y + 330);
  const foes = lv.foes.splice(0).length;
  w.moveWater = () => {};
  const fixed = lv.plats.filter(p => p.kind !== 'cloud'), clouds = lv.plats.filter(p => p.kind === 'cloud');
  const seen = new Map(), heap = [], got = new Set();
  const key = (g, x) => g.id + ':' + Math.round((((x % CIRC) + CIRC) % CIRC) / Q);
  [...lv.plats, ...lv.walls].forEach((p, i) => p.id = i);
  const push = (g, x, y, t, from, act) => {
    const k = key(g, x), s = seen.get(k);
    if (s && s.t <= t) return;
    const node = { g, x, y, t, k, from, act }; seen.set(k, node);
    let i = heap.push(node) - 1;
    while (i && heap[(i - 1) >> 1].t > t) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; heap[i] = node; }
  };
  const pop = () => {
    const r = heap[0], e = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].t < heap[c].t) c++; if (heap[c].t >= e.t) break; heap[i] = heap[c]; i = c; } heap[i] = e; }
    return r;
  };
  const put = (g, x, y) => {
    for (const p of lv.plats) { p.crumble = 0; p.gone = 0; }
    w.time = 0; w.check = { x, y }; w.spawn(); w.p.ground = g; w.events.length = 0;
  };
  // clouds are frozen at three points of their track
  const spots = c => [0, .5, 1].map(k => c.x0 + c.range * k);
  w.moveActors = () => {};
  const run = (nd, dir, hold, steer) => {
    put(nd.g, nd.x, nd.y); const p = w.p; p.vx = steer.still ? 0 : dir * P.run;
    for (let i = 0; i < 260; i++) {
      const t = i * P.step;
      w.step({ x: t < steer.until ? dir : steer.then * dir, jump: t < hold, jumpPressed: i === 0 && hold > 0 });
      for (const e of w.events) if (e.type === 'star' || e.type === 'heart' || e.type === 'shield' || e.type === 'snow' || e.type === 'coin') got.add(e.type + e.x);
      for (const it of lv.items) it.got = false;
      w.events.length = 0;
      if (i > 2 && p.ground) { push(p.ground, p.x, p.y, nd.t + t, nd, { run: { dir, hold, steer } }); return; }
      if (p.y < nd.y - 400) return;
    }
  };
  const steers = [{ until: 9, then: 0 }, { until: .25, then: 0 }, { until: .4, then: -1 }, { until: 9, then: 0, still: true }];
  push(all.plats[0], CELL * 1.5, 0, 0, null);
  let goal = null, count = 0;
  while (heap.length) {
    const nd = pop(); if (seen.get(nd.k) !== nd) continue;
    if (++count % 40 === 0) await new Promise(r => setTimeout(r));
    if (performance.now() - began > 45000) { msgs.push('solver ran out of time'); break; }
    for (const k in all) lv[k] = near(all[k], nd.y);
    if (!goal && Math.abs(wrapD(lv.goal.x, nd.x)) < 20 && Math.abs(lv.goal.y - nd.y) < 4) goal = nd;
    for (const it of lv.items) if (Math.abs(wrapD(it.x, nd.x)) < 24 && Math.abs(it.y - nd.y - 26) < 34) got.add(it.kind + it.x);
    for (const c of lv.checks) if (Math.abs(wrapD(c.x, nd.x)) < 26 && c.y === nd.y) c.ok = true;
    for (const dir of [-1, 1]) {
      // walk one step along the same floor
      const nx = nd.x + dir * Q, g = nd.g;
      put(g, nd.x, nd.y); w.moveX(dir * Q);
      if (Math.abs(wrapD(w.p.x, nx)) < 1) {
        if (g.w > 950 || Math.abs(wrapD(nx, g.x)) <= g.w / 2 + P.footW) push(g, nx, nd.y, nd.t + Q / P.run, nd, { walk: dir });
        else run(nd, dir, 0, steers[0]);
      }
      for (const s of steers) for (const h of [.09, 9]) run(nd, dir, h, s);
    }
    run(nd, 0, 9, steers[0]);
    if (nd.g.kind === 'lift') { const l = nd.g; push({ ...l, id: 'L' + l.id, kind: 'stone', y: l.y1, src: l.id }, nd.x, l.y1, nd.t + 2 + (l.y1 - l.y0) / 125, nd, { lift: l.id }); }
    if (nd.g.kind === 'cloud') for (const x of spots(nd.g)) push({ ...nd.g, id: nd.g.id + 'c' + Math.round(x), kind: 'still', x, src: nd.g.id }, x, nd.y, nd.t + nd.g.time, nd, { ride: nd.g.id, x });
    for (const d of lv.doors) if (Math.abs(wrapD(d.x, nd.x)) < 20 && d.y === nd.y) push(fixed.find(p => p.y === d.to.y && Math.abs(wrapD(p.x, d.to.x)) < p.w / 2), d.to.x, d.to.y, nd.t + 1.7, nd, { door: true });
  }
  Object.assign(lv, all);
  if (!goal) {
    const top = [...seen.values()].reduce((a, b) => (b.y > a.y ? b : a));
    msgs.push(`EXIT UNREACHABLE, highest row ${top.y / ROW} of ${lv.rows}`);
  }
  for (const it of lv.items) if (!got.has(it.kind + it.x)) msgs.push(`${it.kind} unreachable at row ${(it.y / ROW).toFixed(1)} col ${((it.x / CELL) % COLS).toFixed(1)}`);
  for (const c of lv.checks) if (!c.ok) msgs.push(`checkpoint unreachable at row ${c.y / ROW}`);
  if (lv.items.filter(i => i.kind === 'star').length !== 3) msgs.push('needs exactly 3 stars');
  // layout sanity: nothing overlapping
  const S = lv.plats.slice(1);
  S.forEach((a, i) => S.slice(i + 1).forEach(b => {
    const ov = (a.w + b.w) / 2 - Math.abs(wrapD(a.x, b.x)), dr = Math.abs(a.row - b.row);
    if (ov > 1 && dr < 3 && a.kind !== 'cloud' && b.kind !== 'cloud') msgs.push(`cramped: rows ${a.row}/${b.row} at col ${((a.c % COLS) + COLS) % COLS}+${a.len} and ${((b.c % COLS) + COLS) % COLS}+${b.len}`);
  }));
  for (const wl of lv.walls) for (const b of S) if (b.y > wl.y && b.y - 16 < wl.y + wl.h && Math.abs(wrapD(b.x, wl.x)) < (b.w + wl.w) / 2 - 1) msgs.push(`wall at row ${wl.y / ROW} col ${(wl.x / CELL % COLS).toFixed(1)} meets platform row ${b.row} col ${((b.c % COLS) + COLS) % COLS}+${b.len} ${b.kind}`);
  for (const wl of lv.walls) for (const c of clouds) for (let k = 0; k <= 1; k += .05)
    if (Math.abs(wrapD(c.x0 + c.range * k, wl.x)) < (c.w + wl.w) / 2 && c.y + 46 > wl.y && c.y - 16 < wl.y + wl.h) { msgs.push(`cloud on row ${c.row} runs into the wall at row ${wl.y / ROW}`); break; }
  // slowest the climb may be, compared with the best route
  let worst = 9e9;
  for (let nd = goal; nd; nd = nd.from) if (lv.water) worst = Math.min(worst, (nd.y + 90) / lv.water + lv.delay - nd.t);
  const live = goal ? replay(n, goal) : 'no route'; if (typeof live === 'string') msgs.push('live replay: ' + live);
  const coins = lv.items.filter(i => i.kind === 'coin').length;
  return { ok: !msgs.length, line: `tower ${n + 1}: ${lv.rows} rows, ${lv.plats.length} platforms, ${foes} foes, ${coins} coins, best route ${goal ? goal.t.toFixed(0) : '-'}s, live ${typeof live === 'string' ? '-' : `${live.time.toFixed(0)}s with the sea ${live.gap.toFixed(0)}px behind at worst`}, water slack ${worst.toFixed(0)}s, ${count} spots`, msgs };
}

/** Plays the best route in the real, moving world (foes can touch but not hurt). */
function replay(n, goal) {
  const w = new World(n), p = () => w.p, path = []; let gap = 9e9;
  [...w.lv.plats, ...w.lv.walls].forEach((o, i) => o.id = i);
  for (let nd = goal; nd.from; nd = nd.from) path.unshift(nd);
  const step = inp => { p().inv = 1; w.step({ x: 0, ...inp }); w.events.length = 0; if (w.waterOn) gap = Math.min(gap, p().y - w.water); };
  const until = (f, sec, inp) => { for (let i = 0; i < sec * 120; i++) { if (f()) return true; step(inp?.(i)); } return f(); };
  const real = g => w.lv.plats[g.src ?? g.id], fail = (nd, why) => `${why} near row ${(nd.y / ROW).toFixed(0)}, sea ${(p().y - w.water).toFixed(0)}px below`;
  for (let i = 0; i < 10; i++) step();
  for (const nd of path) {
    const a = nd.act, from = nd.from, dest = real(nd.g);
    if (a.walk) { const x0 = p().x, cloud = p().ground?.kind === 'cloud'; if (!until(() => (cloud ? wrapD(p().x, x0) - a.walk * Q : wrapD(p().x, nd.x)) * a.walk >= -3, 1.5, () => ({ x: a.walk }))) return fail(nd, 'could not walk'); if (p().ground?.kind === 'ice') p().vx = 0; }
    else if (a.lift !== undefined) { const l = w.lv.plats[a.lift]; until(() => p().ground === l && !l.go, 1); step({ upPressed: true }); if (!until(() => l.y >= l.y1, 6)) return fail(nd, 'lift stuck'); step(); }
    else if (a.ride !== undefined) { const c = w.lv.plats[a.ride]; if (!until(() => p().ground === c && Math.abs(c.x - a.x) < 5, c.time * 2 + 1, () => { const d = wrapD(c.x, p().x); return { x: Math.abs(d) > 8 ? Math.sign(d) : 0 }; })) return fail(nd, 'cloud ride failed'); }
    else if (a.door) { step({ upPressed: true }); if (!until(() => p().state === 'play', 3)) return fail(nd, 'door failed'); until(() => p().ground, .2); }
    else {
      if (dest?.kind === 'cloud') { const c = dest; if (!until(() => { const x = c.x; return Math.abs(x - nd.g.x) < 8; }, c.time * 2 + 1)) return fail(nd, 'cloud never came'); }
      if (dest?.kind === 'lift' && nd.y === dest.y0 && !until(() => dest.y === dest.y0 && !dest.go, 9)) return fail(nd, 'lift never came back');
      const { dir, hold, steer } = a.run, old = p().ground;
      if (old?.kind === 'cloud') {      // wait for the cloud to pass the take-off point
        const away = () => wrapD(old.x + from.x - from.g.x, p().x);
        if (!until(() => Math.abs(old.x - from.g.x) < 8 && Math.abs(away()) < 12, old.time * 2 + 2, () => ({ x: Math.abs(away()) > 8 ? Math.sign(away()) : 0 }))) return fail(nd, 'missed the cloud');
      }
      if (old && old.kind !== 'cloud') until(() => Math.abs(wrapD(from.x, p().x)) < 6, 2, () => ({ x: Math.sign(wrapD(from.x, p().x)) }));
      if (Math.abs(wrapD(p().x, from.x)) > 14 && real(from.g)?.kind !== 'cloud') return fail(nd, `drifted ${wrapD(p().x, from.x).toFixed(0)}px`);
      if (!old) return fail(nd, 'not standing'); if (old.kind !== 'cloud') p().x = from.x; p().vx = steer.still ? 0 : dir * P.run;
      let i = 0; if (!until(() => i > 2 && p().ground, 3, k => { i = k; const t = k * P.step; if (dest?.kind === 'cloud' || old.kind === 'cloud') { const d = wrapD(dest?.kind === 'cloud' ? dest.x : nd.x, p().x); return { x: Math.abs(d) > 6 ? Math.sign(d) : 0, jump: t < (dest?.kind === 'cloud' || nd.y - from.y > ROW ? 9 : .2), jumpPressed: k === 0 }; }
        return { x: t < steer.until ? dir : steer.then * dir, jump: t < hold, jumpPressed: k === 0 && hold > 0 }; })) return fail(nd, 'fell');
      p().vx = 0;   // the route assumes a stop after each landing
      if (Math.abs(p().y - nd.y) > 3) return fail(nd, `landed on row ${(p().y / ROW).toFixed(1)}`);
    }
    if (p().state !== 'play') return fail(nd, 'state ' + p().state);
  }
  step({ upPressed: true });
  return w.p.state === 'won' ? { time: w.time, gap } : fail(goal, 'exit did not open');
}

let ok = true;
for (let i = 0; i < 5; i++) if (only === null || +only === i) { const r = await solve(i); ok &&= r.ok; out.push((r.ok ? 'OK   ' : 'FAIL ') + r.line, ...r.msgs.map(m => '       ' + m)); }
document.getElementById('o').textContent = out.join('\n');
if (only !== null && only !== 'rules' && only !== 'fuzz' && only !== 'boss') window.RESULT = { ok, text: out.join('\n') };

// ---------------------------------------------------------------- game rules
function rules() {
  const res = [], check = (name, v, got = '') => res.push({ name, ok: !!v, got });
  const mk = (i, f) => { const w = new World(i); w.moveWater = () => {}; const log = []; const go = (sec, inp = {}, until) => { for (let k = 0; k < sec * 120; k++) { w.step({ x: 0, ...inp, ...(k ? { upPressed: false, downPressed: false, jumpPressed: false, attackPressed: false } : {}) }); log.push(...w.events.splice(0).map(e => e.type)); if (until?.()) return; } }; const put = (x, y) => { w.spawn(); w.p.x = x; w.p.y = y + 1; w.p.inv = 0; go(.05); }; f(w, go, put, log); };
  const foe = (w, k) => { const f = w.lv.foes.find(f => f.kind === k); w.lv.foes.length = 0; w.lv.foes.push(f); f.speed = 0; f.dir = 1; return f; };
  mk(0, (w, go, put) => { const l = w.lv.plats.find(p => p.kind === 'lift'); put(l.x, l.y0); check('lift offers itself', w.action()?.type === 'lift'); go(4, { upPressed: true }); check('lift carries Bubu up', Math.abs(w.p.y - l.y1) < 1, w.p.y); go(4, { downPressed: true }); check('lift goes down again', Math.abs(w.p.y - l.y0) < 1, w.p.y); go(4, { upPressed: true }); w.p.x += 80; w.p.ground = null; go(6); check('empty lift returns', l.y === l.y0); });
  mk(0, (w, go, put) => { const d = w.lv.doors[0]; put(d.x, d.y); go(3, { upPressed: true }); check('door leads to its twin', w.p.state === 'play' && Math.abs(wrapD(w.p.x, d.to.x)) < 2 && w.p.y === d.to.y); });
  mk(0, (w, go, put, log) => { const f = foe(w, 'slime'); put(f.x - 5, f.y); check('slime costs one life', w.lives === 4 && w.p.hurt > 0 && w.p.state === 'play', w.lives); go(1); check('then Bubu is briefly safe', w.lives === 4); });
  mk(0, (w, go, put, log) => { const f = foe(w, 'slime'); put(f.x - 45, f.y); go(.5, { attackPressed: true }); check('hammer beats a slime', f.dead && w.coins === 5 && w.lives === 5); });
  mk(3, (w, go, put) => { const f = foe(w, 'grump'); put(f.x - 45, f.y); go(.5, { attackPressed: true }); const once = f.hp; w.p.x = f.x - 45; go(.5, { attackPressed: true }); check('horned slime needs two hits', once === 1 && f.dead); });
  mk(1, (w, go, put) => { const f = foe(w, 'ball'); f.t = 0; put(f.x - 45, f.y); go(.4, { attackPressed: true }); check('ball only gets dizzy', f.stun > 2 && !f.dead); w.p.x = f.x; go(.3); check('dizzy ball is harmless', w.lives === 5); });
  mk(1, (w, go, put, log) => { const f = foe(w, 'ball'); w.check = w.lv.checks[1]; f.t = 0; put(f.x, f.y); go(.5, {}, () => w.p.state === 'dead'); check('ball knocks Bubu out', w.p.state === 'dead' && w.lives === 4); go(1.5); check('and back to the checkpoint', w.p.state === 'play' && Math.abs(w.p.y - w.check.y) < 2); });
  mk(1, (w, go, put) => { const c = w.lv.plats.find(p => p.kind === 'crumble'); put(c.x, c.y); go(1); check('cracked ledge falls', c.gone > 0 && w.p.y < c.y); go(4); check('and grows back', !c.gone); });
  mk(1, (w, go, put) => { const s = w.lv.springs[0]; let top = 0; put(s.x, s.y + 20); go(1.2, {}, () => { top = Math.max(top, w.p.y); }); check('mushroom throws 7+ rows', top - s.y > 7 * ROW, top - s.y); });
  mk(2, (w, go, put) => { const c = w.lv.plats.find(p => p.kind === 'cloud'); w.lv.foes.length = 0; go(.3); put(c.x, c.y); const x = c.x, off = wrapD(w.p.x, c.x); go(2); check('cloud carries Bubu', w.p.ground === c && Math.abs(c.x - x) > 20 && Math.abs(wrapD(w.p.x, c.x) - off) < 1); });
  mk(3, (w, go, put) => { const b = w.lv.plats.find(p => p.kind === 'beltR'); put(b.x - 40, b.y); const x = w.p.x; go(.5); check('belt moves Bubu', wrapD(w.p.x, x) > 20); });
  mk(3, (w, go, put) => { const q = w.lv.walls[0]; w.lv.foes.length = 0; put(q.x - 60, q.y); go(1, { x: 1 }); check('walls are solid', Math.abs(wrapD(q.x, w.p.x) - 31) < 1, wrapD(q.x, w.p.x)); });
  mk(0, (w, go, put) => { put(60, 0); w.water = 40; go(.1); check('sea costs a life', w.lives === 4 && w.p.how === 'splash'); go(1.4); check('sea steps back afterwards', w.water <= w.check.y - 170 && w.waterWait > 1); });
  mk(0, (w, go, put) => { put(60, 0); w.p.shield = true; w.water = 40; go(.05); check('bubble saves from the sea', w.lives === 5 && !w.p.shield && w.p.vy > 400); });
  mk(0, (w, go, put) => { const f = foe(w, 'slime'); put(f.x - 200, f.y); w.p.shield = true; w.p.x = f.x; w.p.y = f.y; go(.1); check('bubble blocks a hit', w.lives === 5 && !w.p.shield); });
  mk(0, (w, go, put, log) => { w.coins = 99; w.addCoins(1); check('P100 gives a life', w.lives === 6); });
  for (let i = 0; i < 5; i++) mk(i, (w, go, put) => {
    // leave at the last checkpoint and come back
    w.check = w.lv.checks.at(-1); w.lives = 3; w.coins = 77; w.stars = [true, false, true]; w.elapsed = 42; w.lv.items[2].got = true; w.lv.foes[1].paid = true;
    const r = JSON.parse(JSON.stringify(w.snapshot())), v = new World(i); v.restore(r); const same = JSON.stringify(v.snapshot()) === JSON.stringify(r);
    for (let k = 0; k < 240; k++) v.step({ x: 0 });
    check(`tower ${i + 1} climb is saved and restored`, same && v.lives === 3 && v.p.state === 'play' && v.p.ground && Math.abs(v.p.y - w.check.y) < 3 && v.water < v.p.y - 100, `${same} ${v.p.state} ${v.p.y} ${w.check.y}`);
  });
  for (let i = 0; i < 5; i++) mk(i, (w, go, put) => {
    // pick up everything and beat everyone, twice over: the tower must pay exactly P250, then P500
    const total = w.lv.items.reduce((s, i) => s + (i.value || 0), 0) + w.lv.foes.reduce((s, f) => s + f.worth, 0);
    const grab = kind => { for (const it of w.lv.items.filter(i => i.kind === kind)) { w.spawn(); w.p.x = ((it.x % CIRC) + CIRC) % CIRC; w.p.y = it.y - 26; w.touch(); } };
    const foes = w.lv.foes; w.lv.foes = []; grab('coin'); w.lv.foes = foes;
    for (let round = 0; round < 2; round++) { for (const f of foes) for (let h = 0; h < 2 && f.kind !== 'ball' && !f.dead; h++) { w.spawn(); w.p.inv = 9; w.p.ground = null; w.p.x = f.x; w.p.y = f.y + (f.h || 0); w.p.face = 1; w.p.atk = .15; w.p.atkHit = new Set(); w.stepAttack(P.step); } w.resetActors(); }
    check(`tower ${i + 1} holds P250`, total === 250 && w.coins === 250 && w.pesos === 250, `${total}/${w.coins}`); w.lv.foes = []; grab('star'); check(`tower ${i + 1} pays P500 with 3 stars`, w.pesos === 500, w.pesos);
  });
  mk(0, (w, go, put, log) => { w.lives = 1; put(60, 0); w.water = 40; go(3); check('no lives left ends the climb', w.p.state === 'over' && log.filter(e => e === 'over').length === 1); });
  mk(0, (w, go, put) => { put(w.lv.goal.x, w.lv.goal.y); go(.1, { upPressed: true }); check('exit wins the tower', w.p.state === 'won'); });
  const w = new World(0); for (let i = 0; i < 120 * 11; i++) w.step({ x: 0 }); const a = w.water; for (let i = 0; i < 1200; i++) w.step({ x: 0 }); check('sea waits, then rises', a === -90 && w.water > -30, w.water);
  w.p.y = 0; w.frozen = 5; const f0 = w.water; for (let i = 0; i < 120; i++) w.step({ x: 0 }); check('snowflake freezes the sea', w.water === f0);
  return res;
}
/** A simple player for the boss: dodges what is close, hits what is open. */
function fight(seed, { gentle = false, phase = 1, careful = true, max = 300 } = {}) {
  const w = new World(5, 9, { gentle, phase }), b = w.boss, log = {}; b.seed = seed; let hits = 0, air = 0, wasIn = 9, lives = 9; const at = [];
  for (let i = 0; i < max * 120; i++) {
    const p = w.p, inp = { x: 0 }, d = wrapD(b.x, p.x), a = Math.abs(d), open = b.st === 'dizzy' && b.left > 0, danger = [];
    for (const o of b.waves) { const e = wrapD(o.x, p.x); if (Math.sign(e) === -o.dir && Math.abs(e) < 52) danger.push('jump'); }
    for (const g of b.pigs) { const e = wrapD(g.x, p.x); if (g.y < 30 && Math.abs(e) < 58) { inp.x = 0; p.face = Math.sign(e) || 1; inp.attackPressed = true; } }
    for (const o of b.bombs) if (Math.abs(wrapD(o.tx, p.x)) < 34 && o.t > .3) inp.x = Math.sign(wrapD(p.x, o.tx)) || 1;
    if (b.st === 'air') { const land = b.from + b.by, e = wrapD(p.x, land); if (Math.abs(e) < 80) inp.x = Math.sign(e) || 1; }
    if (b.st === 'spin' && a < 95 && Math.sign(d) === -b.way) danger.push('jump');
    const gift = b.gifts[0];
    if (!inp.x && !danger.length) {
      if (open || (p.love && b.st !== 'drop' && b.st !== 'mad' && b.y < 60 && a < 120)) { if (a > 62) inp.x = Math.sign(d); else { p.face = Math.sign(d) || 1; inp.attackPressed = true; } }
      else if (gift && Math.abs(wrapD(gift.x, p.x)) > 8) inp.x = Math.sign(wrapD(gift.x, p.x));
      else if (a < 100 && b.st !== 'dizzy' && b.st !== 'throne') inp.x = -Math.sign(d);
    }
    if (danger.length && careful && p.ground) { inp.jumpPressed = true; air = i; } inp.jump = i - air < 40;
    w.step(inp); for (const e of w.events) log[e.type] = (log[e.type] || 0) + 1; w.events.length = 0;
    if (w.lives < lives) hits++; if (w.lives < 5) w.lives = 9; lives = w.lives;
    if (b.phase !== wasIn) { wasIn = b.phase; at.push(Math.round(i / 120)); }
    if (![p.x, p.y, b.x, b.y, p.vx, p.vy].every(Number.isFinite)) return { lost: true };
    if (p.state === 'won') return { time: i / 120, hits, at, log };
  }
  return { time: 0, hits, at, log, st: b.st, hp: b.hp };
}
if (only === null || only === 'boss') {
  const show = [], bad = []; const runs = [1, 2, 3, 4, 5, 6].map(s => fight(s * 77)), calm = [11, 12, 13].map(s => fight(s, { gentle: true }));
  for (const r of [...runs, ...calm]) { if (!r.time) bad.push('not beaten ' + JSON.stringify(r)); show.push(`${r.time.toFixed(0)}s, hit ${r.hits}x (rounds at ${r.at})`); }
  for (const ph of [2, 3]) { const r = fight(5, { phase: ph }); if (!r.time) bad.push(`starting in round ${ph} fails ` + JSON.stringify(r)); }
  { const w = new World(5); let over = false; for (let i = 0; i < 120 * 240 && !over; i++) { w.step({ x: 0 }); w.events.length = 0; over = w.p.state === 'over'; } if (!over) bad.push('standing still should lose'); }
  { const w = new World(5); let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; let inp = { x: 0 }; for (let i = 0; i < 120 * 600; i++) { if (i % 14 === 0) inp = { x: [-1, 0, 1][rnd() * 3 | 0], jump: rnd() < .5, jumpPressed: rnd() < .4, upPressed: rnd() < .2, attackPressed: rnd() < .4 }; w.lives = 9; w.step(inp); w.events.length = 0; if (![w.p.x, w.p.y, w.boss.x, w.boss.y].every(Number.isFinite)) { bad.push('lost position'); break; } if (w.p.state === 'won') break; } }
  out.push(`${bad.length ? 'FAIL' : 'OK  '} boss: ${show.join(' | ')}`, '       events ' + JSON.stringify(runs[0].log), ...bad.map(x => '       ' + x)); document.getElementById('o').textContent = out.join('\n'); window.RESULT = { ok: ok && !bad.length, text: out.join('\n') };
}
if (only === null || only === 'rules') {
  const r = rules(), bad = r.filter(x => !x.ok);
  out.push(`${bad.length ? 'FAIL' : 'OK  '} rules: ${r.length - bad.length}/${r.length}`, ...bad.map(x => `       ${x.name} (${x.got})`));
  document.getElementById('o').textContent = out.join('\n'); window.RESULT = { ok: ok && !bad.length, text: out.join('\n') };
}

// ----------------------------------------------- floors, random play, songs
import { SONGS, parseBar } from '../js/songs.js';
import { Song } from '../js/music.js';
const index = await fetch('../assets/sounds/index.json').then(r => r.json());
import { TOWERS } from '../js/levels.js';
import { CIRC as AROUND } from '../js/config.js';

/** Bubu must stay a real place on the tower whatever he stands on. */
const sane = w => [w.p.x, w.p.y, w.p.vx, w.p.vy, w.water].every(Number.isFinite) && w.p.x >= 0 && w.p.x <= AROUND;
function floors(n) {
  const bad = [], w = new World(n); w.lv.foes.length = 0; w.moveWater = () => {}; let stood = 0;
  const all = [...w.lv.plats.map(o => [o, () => o.y]), ...w.lv.walls.map(o => [o, () => o.y + o.h])];
  for (const [o, top] of all) for (const inp of [{ x: 0 }, { x: 1 }, { x: 0, jumpPressed: true, jump: true }, { x: -1, attackPressed: true }]) {
    w.spawn(); w.p.x = ((o.x % AROUND) + AROUND) % AROUND; w.p.y = top() + 6; o.gone = 0; o.crumble = 0;
    for (let i = 0; i < 12; i++) w.step({ x: 0 }); if (w.p.ground === o) stood++;
    for (let i = 0; i < 60; i++) w.step(i ? { ...inp, jumpPressed: false, attackPressed: false } : inp);
    w.events.length = 0; if (!sane(w)) { bad.push(`${o.kind} at row ${(top() / ROW).toFixed(0)}`); break; }
  }
  return { bad, stood, of: all.length * 4 };
}
/** Minutes of button mashing from random spots, with foes and sea. */
function mash(n, minutes) {
  let s = 99 + n; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, w = new World(n); let inp = { x: 0 }, ends = 0;
  let cur = w;
  for (let i = 0; i < minutes * 7200; i++) {
    if (i % 14 === 0) inp = { x: [-1, 0, 1, 1][r() * 4 | 0], jump: r() < .6, jumpPressed: r() < .4, upPressed: r() < .15, downPressed: r() < .05, attackPressed: r() < .2 };
    if (i % 900 === 0 && cur.p.state === 'play') { const all = [...cur.lv.plats, ...cur.lv.walls], o = all[r() * all.length | 0]; cur.p.ground = null; cur.p.x = ((o.x % AROUND) + AROUND) % AROUND; cur.p.y = o.y + (o.h || 0) + 20; cur.water = Math.min(cur.water, cur.p.y - 200); }
    cur.step(inp); cur.events.length = 0; inp = { ...inp, jumpPressed: false, upPressed: false, downPressed: false, attackPressed: false };
    if (!sane(cur)) return `position lost after ${(i / 120).toFixed(0)}s at row ${cur.p.y / ROW}, on ${cur.p.ground?.kind}`;
    if (cur.p.state === 'over' || cur.p.state === 'won') { ends++; cur = new World(n); }
  }
  return ends;
}
function songs() {
  const bad = [];
  for (const [id, s] of Object.entries(SONGS)) {
    for (const [sec, n, lead, band] of s.form) if (n > s[sec].length || (lead && !(lead in index)) || band.split(' ').some(x => { const [who, how] = x.split(':'); return !(who === 'perc' || who in index) || typeof Song.prototype[how] !== 'function'; })) bad.push(`${id}: bad arrangement line ${sec} ${lead} ${band}`);
    for (const k of ['A', 'B']) s[k].forEach((t, i) => {
      const b = parseBar(t); if (b.length !== s.bar) bad.push(`${id} ${k}${i + 1}: ${b.length} steps instead of ${s.bar}`);
      for (const n of b.notes) if (n.len >= 4 || n.at === 0) for (const tones of [b.chords[n.at >= s.bar / 2 ? b.chords.length - 1 : 0].tones]) for (const c of tones) {      // long notes may not rub a semitone above a chord note
        if (((n.midi - c) % 12 + 12) % 12 === 1 && !tones.some(x => (n.midi - x) % 12 === 0)) bad.push(`${id} ${k}${i + 1}: ${t}`);
      }
    });
  }
  return bad;
}
if (only === null || only === 'fuzz') {
  const lines = []; let good = true;
  for (let i = 0; i < TOWERS.length; i++) {
    const f = floors(i), m = mash(i, 12); if (f.bad.length || typeof m === 'string') good = false;
    lines.push(`${f.bad.length || typeof m === 'string' ? 'FAIL' : 'OK  '} tower ${i + 1}: stood on ${f.stood}/${f.of} floor checks${f.bad.length ? ', broken: ' + f.bad.join(', ') : ''}; 12 min of random play ${typeof m === 'string' ? m : `fine (${m} endings)`}`);
  }
  const sb = songs(); if (sb.length) good = false; lines.push(`${sb.length ? 'FAIL' : 'OK  '} songs`, ...sb.map(x => '       ' + x));
  out.push(...lines); document.getElementById('o').textContent = out.join('\n');
  window.RESULT = { ok: good && (window.RESULT?.ok ?? true), text: out.join('\n') };
}
