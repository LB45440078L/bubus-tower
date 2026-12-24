// A little band of recorded instruments (assets/sounds, see CREDITS.txt there).
// What keeps it from sounding like a machine: every player drifts a few
// milliseconds off the beat, phrases swell and relax, the tempo breathes and
// slows into the end of a section, chords are rolled, and brightness follows touch.
//
// Playing styles: guitar:pick fingerpicking, harp:roll arpeggios, piano:tenths
// wide left hand, piano:ostinato, strings:pad, bass:soft, pizz:waltz / pizz:off,
// x:guide slow inner voice, x:answer replies while the tune holds a long note.
import { SONGS, parseBar, players } from './songs.js';

const RATE = 32000;
//            level, pan, hall, release, start early, held?
const DESK = {
  piano: [.62, -.08, .3, .5, 0], harp: [.5, .38, .5, .9, 0], guitar: [.6, -.36, .28, .35, 0], bass: [.54, 0, .08, .16, 0], pizz: [.4, .3, .4, .3, 0], box: [.42, .12, .55, .9, .01],
  flute: [.5, .1, .5, .16, .05, 1], ocarina: [.42, .1, .5, .14, .02, 1], clarinet: [.44, -.12, .45, .15, .03, 1], oboe: [.38, .14, .5, .15, .05, 1], violin: [.44, .16, .55, .22, .07, 1], cello: [.42, -.2, .5, .3, .09, 1], strings: [.29, 0, .6, .7, .12, 1],
};
const rnd = (a = 1) => (Math.random() + Math.random() - 1) * a;      // mostly small, sometimes larger

export class Band {
  constructor(ctx, out, base = 'assets/sounds/') {
    this.ctx = ctx; this.base = base; this.inst = {}; this.loads = {};
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 15000;   // closes when paused
    this.tone.connect(out);
    // a small wooden hall
    const n = Math.floor(ctx.sampleRate * 2.3), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((Math.random() * 2 - 1) - y) * (.62 - .5 * t); d[i] = y * (1 - t) ** 3 * Math.min(1, i / 700); } }
    const hall = ctx.createConvolver(); hall.buffer = ir; this.hall = this.gain(.55, hall); hall.connect(this.tone);
    const nb = this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }

  need(names) { return Promise.all(names.map(n => this.loads[n] ??= this.fetch(n).catch(e => { delete this.loads[n]; throw e; }))); }
  async fetch(name) {
    this.index ??= fetch(this.base + 'index.json').then(r => r.json()).catch(e => { this.index = null; throw e; });
    const [index, bin] = await Promise.all([this.index, fetch(this.base + name + '.bin').then(r => { if (!r.ok) throw Error(name); return r.arrayBuffer(); })]);
    const dec = new OfflineAudioContext(1, 1, RATE), held = DESK[name][5];
    const set = await Promise.all(index[name].map(async ([midi, at, len]) => {
      const u = await dec.decodeAudioData(bin.slice(at, at + len)), a = u.getChannelData(0), b = u.numberOfChannels > 1 ? u.getChannelData(1) : a, m = new Float32Array(a.length);
      let peak = 0, sum = 0; for (let i = 0; i < m.length; i++) { m[i] = (a[i] + b[i]) / 2; peak = Math.max(peak, Math.abs(m[i])); }
      let on = 0; while (Math.abs(m[on]) < peak * .02) on++;
      let end = m.length; if (!held) while (end > on + RATE && Math.abs(m[end - 1]) < peak * .004) end--;
      const e0 = on + (held ? RATE * .4 : 0) | 0, e1 = on + RATE * (held ? 1.5 : .16) | 0; for (let i = e0; i < e1; i++) sum += m[i] * m[i];
      const buf = dec.createBuffer(1, end - on, RATE); buf.copyToChannel(m.subarray(on, end), 0);
      return { midi, buf, gain: (held ? .13 : .2) / Math.sqrt(sum / (e1 - e0)) };
    }));
    // every recording about equally loud, without blowing up the short high ones
    const mid = set.map(q => q.gain).sort((a, b) => a - b)[set.length >> 1];
    for (const q of set) q.gain = Math.min(mid * 1.5, Math.max(mid * .65, q.gain));
    this.inst[name] = set;
  }
}

export class Song {
  constructor(band, id, start) {
    this.b = band; this.id = id; this.s = SONGS[id]; const c = band.ctx;
    this.out = band.gain(0, band.tone); this.wet = band.gain(0, band.hall);
    for (const g of [this.out, this.wet]) { g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(1, start + .4); }
    this.rush = band.gain(0, this.out);           // extra pulse for when the sea is close
    this.desk = {}; for (const n of players(id)) { const [lv, pan, hall] = DESK[n], g = band.gain(lv), p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.out); p.connect(band.gain(hall, this.wet)); this.desk[n] = { g, drift: 0 }; }
    this.secs = Object.fromEntries(['A', 'B'].map(k => [k, this.s[k].map(parseBar)]));
    this.pass = 0; this.barN = 0; this.step = 0; this.t = start + .05; this.speed = 1; this.count = 0; this.near = {};
  }
  fill(until) { while (this.t < until && !this.done) this.tick(); }
  stop(t, fade = .9) { this.done = true; for (const g of [this.out, this.wet]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3); } setTimeout(() => { this.out.disconnect(); this.wet.disconnect(); }, fade * 1000 + 2500); }
  danger(on) { if (this.hot === on) return; this.hot = on; this.rush.gain.setTargetAtTime(on ? 1 : 0, this.b.ctx.currentTime, .4); this.speed = on ? 1.07 : 1; }

  // --- the conductor -------------------------------------------------------
  tick() {
    const s = this.s, [sec, bars, lead, band] = s.form[this.pass], list = this.secs[sec], bar = list[this.barN], i = this.step, N = s.bar;
    const last = this.barN === bars - 1, half = bar.chords.length > 1 && i >= N / 2 ? 1 : 0, ch = bar.chords[half];
    // tempo breathes, and leans back before a new section
    const sway = 1 + .014 * Math.sin((this.barN + i / N) * Math.PI / 4), rit = last ? 1 + .1 * (i / N) ** 2 * (this.pass === s.form.length - 1 ? 2 : 1) : 1;
    const st = 60 / s.bpm / 4 * sway * rit / this.speed, t = this.t + (i % 4 === 2 ? (s.swing || 0) * st : 0);
    this.arc = .84 + .24 * Math.sin(((this.barN % 4) + i / N) / 4 * Math.PI);           // a four-bar breath
    const next = (last ? this.secs[s.form[(this.pass + 1) % s.form.length][0]][0] : list[this.barN + 1]).chords[0];
    const c = { i, t, st, N, ch, bar, last, next, span: N / bar.chords.length, fresh: i % (N / bar.chords.length) === 0, lead };
    if (lead) this.sing(lead, c);
    for (const w of band.split(' ')) { const [who, how] = w.split(':'); this[how](c, who); }
    if (i % 2 === 0) this.dust(t, .035 + (i % 4 ? 0 : .03), 5200, .05, this.rush); if (i % 4 === 0) this.thud(t, .3, this.rush);
    this.t += st;
    if (++this.step >= N) { this.step = 0; this.count++; if (++this.barN >= bars) { this.barN = 0; this.pass = (this.pass + 1) % s.form.length; } }
  }

  // --- the players ---------------------------------------------------------
  /** One note. `m` is written in C; touch is 0..1. */
  note(who, m, t, dur, touch, late = 0) {
    const set = this.b.inst[who]; if (!set) return;
    const c = this.b.ctx, d = this.desk[who], [, , , rel, early, held] = DESK[who], p = m + this.s.key;
    d.drift = d.drift * .8 + rnd(.004);                                                  // each player wanders a little
    let q = set[0]; for (const x of set) if (Math.abs(x.midi - p) < Math.abs(q.midi - p)) q = x;
    const at = Math.max(c.currentTime, t + d.drift + rnd(.006) + late - early), v = Math.min(1, Math.max(.08, touch * this.arc * (1 + rnd(.12)))), rate = 2 ** ((p - q.midi) / 12) * (1 + rnd(.0016));
    const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); src.buffer = q.buf; src.playbackRate.value = rate;
    f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = Math.min(14000, 700 + 440 * 2 ** ((p - 69) / 12) * (1.2 + v * (held ? 4.5 : 4)));
    const room = q.buf.duration / rate - .05, stop = Math.min(at + dur + early, at + room - rel * .6), peak = q.gain * v ** 1.35;
    if (held) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak * .82, at + .05 + early); g.gain.linearRampToValueAtTime(peak, at + Math.min(.5, dur * .5) + early); }
    else g.gain.setValueAtTime(peak, at);
    g.gain.setTargetAtTime(0, Math.max(at + .06, stop), rel / 3); src.connect(f).connect(g).connect(d.g); src.start(at); src.stop(Math.min(at + room + .05, stop + rel * 2));
  }
  /** Chord notes from `lo` upward. */
  ladder(ch, lo, n) { const K = this.s.key, out = []; for (let m = lo; out.length < n && m < 110; m++) if (ch.tones.some(x => (m - K - x + 240) % 12 === 0)) out.push(m - K); return out; }
  low(ch, lo) { const K = this.s.key; let m = lo; while ((m - K - ch.bass + 240) % 12) m++; return m - K; }

  sing(who, c) {
    for (const n of c.bar.notes) {
      if (n.at !== c.i) continue;
      const held = DESK[who][5], strong = c.i % 8 === 0 ? .06 : c.i % 4 === 0 ? .02 : -.05, touch = .8 + strong + (n.midi - 76) * .011, down = who === 'guitar' || who === 'clarinet' ? 12 : 0, m = n.midi - down;
      const d = n.len * c.st * (held ? .97 : 1.5) + (held ? .04 : .25), late = .012 + (n.len >= 8 ? .008 : 0);
      if (n.len >= 6 && this.count % 4 === 3 && !c.i) { this.note(who, m + (this.scale(m + 2) ? 2 : 1), c.t - .085, .09, touch * .6); }      // a small grace note
      this.note(who, m, c.t, d, touch, late);
      // pianos, harps and guitars fill long notes with a softer one below
      if (!held && n.len >= 4 && (c.i % 8 === 0)) { const under = this.ladder(c.ch, m + this.s.key - 10, 3).filter(x => x < m - 2).pop(); if (under) this.note(who, under, c.t, d, touch * .55, late + .014); }
    }
  }
  scale(m) { return [0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12); }

  pick(c, who) {
    if (c.i % 2) return; const b = this.low(c.ch, 40), u = this.ladder(c.ch, Math.max(54, b + this.s.key + 9), 4), e = c.i / 2, w = c.N === 12;
    const P = w ? [['b'], [0], [1], [2], [1], [0]] : this.count % 2 ? [['b', 2], [0], [1], [2], ['f'], [1], [3], [1]] : [['b'], [1], [2], [0], ['f'], [2], [1], [3]];
    for (const x of P[e]) {
      if (x !== 'b' && x !== 'f' && Math.random() < .06) continue;
      const m = x === 'b' ? b : x === 'f' ? (c.span < c.N ? b : this.fifth(c.ch, b)) : u[x];
      this.note(who, m, c.t, c.st * (typeof x === 'string' ? 7 : 5), typeof x === 'string' ? .56 : .42 + (e % 2 ? -.04 : .03), typeof x === 'string' ? 0 : .006);
    }
  }
  fifth(ch, b) { const f = ch.root === ch.bass ? b + 7 : this.low({ bass: ch.root }, b + this.s.key + 1); return f; }
  roll(c, who) {
    if (c.i % 2) return; const l = this.ladder(c.ch, 50, 8), e = (c.i % c.span) / 2, up = this.count % 2 ? [0, 2, 3, 4, 5, 4, 3, 2] : [0, 1, 2, 3, 4, 5, 6, 4];
    this.note(who, l[(c.N === 12 ? [0, 1, 2, 3, 4, 3] : up)[e]], c.t, c.st * 8, (e ? .36 : .48) + e * .008, rnd(.005));
    if (c.last && c.i >= c.N - 4) { const g = this.ladder(c.ch, 62 + (c.i - c.N + 4) * 5, 4); g.forEach((m, k) => this.note(who, m, c.t + k * c.st * .5, c.st * 6, .3 + k * .03)); }   // sweep into the next section
  }
  tenths(c, who) {
    if (c.i % 2) return; const b = this.low(c.ch, 38), u = this.ladder(c.ch, b + this.s.key + 7, 4), e = (c.i % c.span) / 2;
    const P = c.N === 12 ? [b, 0, u[0], u[1], u[2], u[1]] : c.span < c.N ? [b, u[0], u[2], u[1]] : this.count % 2 ? [b, 0, u[0], u[1], u[2], 0, u[1], u[0]] : [b, u[0], u[1], u[2], u[3], u[2], u[1], 0];
    if (P[e]) this.note(who, P[e], c.t, c.st * (e ? 7 : 12), e ? .37 : .5, e ? .004 : 0);
  }
  ostinato(c, who) {
    if (c.i === 0 || (c.fresh && c.i)) this.note(who, this.low(c.ch, 38), c.t, c.st * 14, .5);
    if (c.i % 2) return; const u = this.ladder(c.ch, 58, 4), e = c.i / 2; this.note(who, u[[0, 2, 1, 2, 3, 2, 1, 2][e]], c.t, c.st * 5, e % 4 ? .34 : .42);
  }
  pad(c, who) {
    const len = c.st * c.span, twice = len > 2.5, sub = c.i % c.span;
    if (sub && !(twice && sub === c.span / 2)) return;
    const mid = this.near[who] || 62, notes = c.ch.tones.slice(0, 4).map(x => { let m = x + this.s.key + 48; while (m < mid - 6) m += 12; while (m > mid + 6) m -= 12; return m; });
    if (!sub) this.near[who] = Math.min(66, Math.max(58, notes.reduce((a, b) => a + b) / notes.length));
    const root = this.low(c.ch, 43); [root, ...notes.map(m => m - this.s.key)].forEach((m, k) => this.note(who, m, c.t, len / (twice ? 2 : 1) + .25, k ? .4 : .46, k * .012));
  }
  soft(c, who) {
    const b = this.low(c.ch, 31), sub = c.i % c.span;
    if (sub === 0) this.note(who, b, c.t, c.st * (c.N === 12 ? 9 : 6.5), .6, .004);
    else if (c.N === 16 && c.span === 16 && c.i === 8) this.note(who, this.count % 2 ? b : this.fifth(c.ch, b), c.t, c.st * 5, .48);
    else if (c.i === c.N - 2 && this.count % 4 === 3) { const n = this.low(c.next, 31); this.note(who, n + (n > b ? (this.scale(n - 2) ? -2 : -1) : (this.scale(n + 2) ? 2 : 1)), c.t, c.st * 1.8, .4); }   // a step into the next chord
  }
  waltz(c, who) { if (c.i === 4 || c.i === 8) this.ladder(c.ch, 57, 3).forEach((m, k) => this.note(who, m, c.t, c.st * 3, .36, k * .009)); }
  off(c, who) { if (c.i % 8 === 4) this.ladder(c.ch, 57, 3).forEach((m, k) => this.note(who, m, c.t, c.st * 3, .4, k * .009)); else if (c.i === 14 && this.count % 2) this.note(who, this.ladder(c.ch, 64, 1)[0], c.t, c.st * 2, .34); }
  /** A slow inner line on the colour notes of each chord. */
  guide(c, who) {
    if (!c.fresh) return; const from = this.near[who + 'g'] || (who === 'cello' ? 55 : 67), K = this.s.key, want = c.ch.tones.slice(1).filter((_, k) => k !== 1 || c.ch.tones.length < 4); let best = null;
    for (const x of want) for (let m = from - 7; m <= from + 7; m++) if ((m - K - x + 240) % 12 === 0 && (best === null || Math.abs(m - from + .3) < Math.abs(best - from + .3))) best = m;
    this.near[who + 'g'] = Math.min(from + 3, Math.max(from - 3, best)); if (this.near[who + 'g'] > 72 || this.near[who + 'g'] < 50) this.near[who + 'g'] = who === 'cello' ? 55 : 67;
    this.note(who, best - K, c.t, c.st * c.span * .96, .42, .02);
  }
  answer(c, who) {
    const n = c.bar.notes.find(n => n.len >= 8 && n.at + 4 === c.i); if (!n || this.count % 2 === 0) return;
    const l = this.ladder(c.bar.chords.at(-1), n.midi + this.s.key + (who === 'clarinet' || who === 'piano' ? -11 : 2), 3), seq = this.count % 4 === 1 ? l : [l[2], l[1], l[0]];
    seq.forEach((m, k) => this.note(who, m, c.t + k * 2 * c.st, c.st * (k === 2 ? 5 : 2.2), .42 - k * .03, .01));
  }

  // --- very light percussion ----------------------------------------------
  shaker(c) { if (c.i % 2 === 0) this.dust(c.t + rnd(.005), (c.i % 4 === 2 ? .034 : .018) * this.arc, 6500, .06); if (c.N === 16 && c.i % 16 === 0) this.thud(c.t, .16); }
  clock(c) { if (c.i % 4 === 0) this.tock(c.t, c.i % 8 ? 1500 : 1150, .03); if (c.i % 4 === 2) this.dust(c.t, .016, 6500, .05); if (c.i % 16 === 0) this.thud(c.t, .16); }
  bells(c) { if (c.i % 8 === 4 && this.count % 2 === 0) for (const [f, v] of [[2637, .012], [3951, .008], [5274, .006]]) this.ping(c.t + rnd(.01), f * 2 ** (this.s.key / 12), v, .9); }
  env(t, v, d, to) { const g = this.b.gain(0, to || this.out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(v * .003, t + d); return g; }
  dust(t, v, f, d, to) { const c = this.b.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = this.b.noise; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .7; t = Math.max(t, c.currentTime); s.connect(q).connect(this.env(t, v, d, to)); s.start(t, Math.random() * .5); s.stop(t + d); }
  ping(t, f, v, d) { const o = this.b.ctx.createOscillator(), g = this.env(t, v, d); o.frequency.value = f; o.connect(g); g.connect(this.wet); o.start(t); o.stop(t + d); }
  tock(t, f, v) { this.ping(t, f, v, .05); }
  thud(t, v, to) { const o = this.b.ctx.createOscillator(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(48, t + .1); o.connect(this.env(t, v, .22, to)); o.start(t); o.stop(t + .23); }
}
