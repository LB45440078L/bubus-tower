// A small band: bell, flute, pulse lead, pluck, pad, bass and drums, with echo
// and a synthetic hall. It plays one entry of songs.js in an endless loop.
import { SONGS, parseBar } from './songs.js';

const hz = m => 440 * 2 ** ((m - 69) / 12);

/** Shared effects and sounds, one per audio context. */
export class Band {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 15000;   // closes when paused
    this.tone.connect(out);
    this.dry = this.gain(1, this.tone);
    // hall: decaying stereo noise, darker as it fades
    const sec = 1.9, n = Math.floor(ctx.sampleRate * sec), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((Math.random() * 2 - 1) - y) * (.75 - .6 * t); d[i] = y * (1 - t) ** 3.2 * Math.min(1, i / 300); } }
    const hall = ctx.createConvolver(); hall.buffer = ir; this.hall = this.gain(.5, hall); hall.connect(this.tone);
    this.echo = this.gain(.3); const l = ctx.createDelay(2), r = ctx.createDelay(2), fb = this.gain(.34), pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(), dark = ctx.createBiquadFilter();
    dark.type = 'lowpass'; dark.frequency.value = 2400; pl.pan.value = -.6; pr.pan.value = .6;
    this.echo.connect(dark).connect(l); l.connect(pl).connect(this.tone); l.connect(r); r.connect(pr).connect(this.tone); r.connect(fb).connect(l); this.delays = [l, r];
    const len = ctx.sampleRate, nb = this.noise = ctx.createBuffer(1, len, len), nd = nb.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    // a 25% pulse without the harsh top
    const H = 14, re = new Float32Array(H), im = new Float32Array(H); for (let k = 1; k < H; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * .25) * Math.exp(-k * .09); this.pulse = ctx.createPeriodicWave(re, im);
  }
  gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  tempo(beat) { this.delays[0].delayTime.value = beat * .75; this.delays[1].delayTime.value = beat * .75; }
}

export class Song {
  constructor(band, id, start) {
    const c = band.ctx; this.b = band; this.id = id; this.s = SONGS[id];
    this.bus = band.gain(0, band.dry); this.sendH = band.gain(1, band.hall); this.sendE = band.gain(1, band.echo);
    for (const g of [this.bus, this.sendH, this.sendE]) { g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(1, start + .5); }
    this.rush = band.gain(0, this.bus);          // extra percussion for when the sea is close
    this.secs = Object.fromEntries(['A', 'B'].map(k => [k, this.s[k].map(parseBar)]));
    this.pass = 0; this.barN = 0; this.step = 0; this.t = start; this.speed = 1; this.voice = null; this.on = new Set();
    this.beat = 60 / this.s.bpm; band.tempo(this.beat);
  }
  /** Queues everything that starts before `until`. */
  fill(until) { while (this.t < until && !this.done) this.tick(); }
  stop(t, fade = .7) { this.done = true; for (const g of [this.bus, this.sendH, this.sendE]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3); } setTimeout(() => [this.bus, this.sendH, this.sendE].forEach(g => g.disconnect()), fade * 1000 + 3000); }
  danger(on) { if (this.hot === on) return; this.hot = on; this.rush.gain.setTargetAtTime(on ? 1 : 0, this.b.ctx.currentTime, .3); this.speed = on ? 1.07 : 1; }

  tick() {
    const s = this.s, [sec, who, playing] = s.form[this.pass], bars = this.secs[sec], bar = bars[this.barN], i = this.step, st = this.beat / 4 / this.speed;
    const t = this.t + (i % 4 === 2 ? s.swing * st : 0) + (Math.random() - .5) * .006, has = w => playing.includes(w), K = s.key;
    if (i === 0) this.voicing(bar);
    const v = this.voice, last = this.barN === bars.length - 1;
    if (i === 0 && has('pad')) this.pad(v, t, st * s.bar);
    const b = s.bass[i]; if (has('bass') && b !== '.') { let root = 36 + (bar.bass + K + 24) % 12; if (root < 40) root += 12; const up = b === '2' ? 7 : b === '4' ? 12 : 0; this.bassN(root + (up === 7 && !bar.tones.some(x => (x - bar.bass + 24) % 12 === 7) ? 12 : up), t, st * (s.bar === 12 ? 6 : 3.2)); }
    const a = s.arp[i]; if (has('arp') && a !== '.') { const n = v[+a % v.length] + 12 * Math.floor(+a / v.length) + 12; this[s.arpBy](n, t, st * 3, s.arpBy === 'bell' ? .07 : .11, ((i * 5) % 7 - 3) / 6); }
    for (const n of bar.notes) if (n.at === i && who) {
      const loud = i % 8 === 0 ? 1 : .88, d = n.len * st; this[who](n.midi + K, t, d, { bell: .27, flute: .26, lead: .16, pluck: .36 }[who] * loud, 0, true);
      if (has('harmony') && n.len >= 4) { const h = this.below(n.midi + K, bar, K); this.flute(h, t, d, .1, .35); }
    }
    if (has('drums')) {
      const D = s.drums, hit = k => D[k]?.[i] === 'x';
      if (hit('k')) this.kick(t, .4); if (hit('s')) this.snare(t, .16); if (hit('t')) this.rim(t, .12); if (hit('h')) this.hat(t, i % 4 === 2 ? .13 : .08);
      if (last && s.bar === 16 && i >= 12) this.snare(t, .05 + (i - 12) * .03);      // little fill into the next pass
    }
    if (i === 0 && this.barN === 0 && has('drums')) this.hiss(t, 1.3, .06, 6000, this.sendH);
    if (i % 2 === 0) this.hat(t, .07, this.rush); if (i % 4 === 0) this.kick(t, .32, this.rush);
    this.t += st;
    if (++this.step >= s.bar) { this.step = 0; if (++this.barN >= bars.length) { this.barN = 0; this.pass = (this.pass + 1) % s.form.length; } }
  }
  /** Chord notes near the previous ones, so harmonies glide instead of jumping. */
  voicing(bar) {
    const mid = this.voice ? this.voice.reduce((a, b) => a + b) / this.voice.length : 57;
    this.voice = bar.tones.map(x => { let n = (x + this.s.key + 24) % 12 + 48; while (n < mid - 6) n += 12; while (n > mid + 6) n -= 12; return n < 50 ? n + 12 : n; }).sort((a, b) => a - b);
  }
  below(m, bar, K) { for (let n = m - 3; n > m - 11; n--) if (bar.tones.some(x => (x + K - n + 120) % 12 === 0)) return n; return m - 12; }

  // --- instruments ---------------------------------------------------------
  env(t, a, d, v, pan = 0, hall = 0, echo = 0) {
    const c = this.b.ctx, g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.connect(p).connect(this.bus);
    if (hall) p.connect(this.b.gain(hall, this.sendH)); if (echo) p.connect(this.b.gain(echo, this.sendE));
    return g;
  }
  osc(type, f, t, end, to, det = 0) { const o = this.b.ctx.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  wobble(oscs, t, end, cents, rate = 5.4) { const g = this.b.gain(0); g.gain.setValueAtTime(0, t + .16); g.gain.linearRampToValueAtTime(cents, t + .42); this.osc('sine', rate, t, end, g); for (const o of oscs) g.connect(o.detune); }
  bell(m, t, d, v, pan = 0, solo) {
    const f = hz(m), L = Math.min(2.2, .7 + d * 1.2), g = this.env(t, .003, L, v, pan, solo ? .5 : .35, solo ? .5 : .15); g.gain.exponentialRampToValueAtTime(.0004, t + L);
    const c = this.osc('sine', f, t, t + L, g), mg = this.b.gain(0); mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(1, t + .28); this.osc('sine', f * 3.5, t, t + .4, mg); mg.connect(c.frequency);
    const h = this.b.gain(.22, g); this.osc('sine', f * 2.003, t, t + L, h);
  }
  flute(m, t, d, v, pan = 0) {
    const f = hz(m), end = t + d * .97 + .12, g = this.env(t, .045, d, v, pan, .45, .3); g.gain.setValueAtTime(v, t + .05); g.gain.linearRampToValueAtTime(v * .72, t + Math.max(.08, d * .85)); g.gain.linearRampToValueAtTime(0, end);
    const o = this.osc('triangle', f, t, end, g), h = this.b.gain(.2, g), o2 = this.osc('sine', f * 2, t, end, h); if (d > .35) this.wobble([o, o2], t, end, 13);
    this.hiss(t, .07, v * .16, Math.min(9000, f * 3), g);
  }
  lead(m, t, d, v, pan = 0) {
    const c = this.b.ctx, f = hz(m), end = t + d * .94 + .09, g = this.env(t, .012, d, v, pan, .3, .42), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1; lp.frequency.setValueAtTime(4600, t); lp.frequency.exponentialRampToValueAtTime(2000, t + .3); lp.connect(g);
    g.gain.exponentialRampToValueAtTime(v * .62, t + .16); g.gain.setValueAtTime(v * .62, Math.max(t + .17, end - .09)); g.gain.linearRampToValueAtTime(0, end);
    const o = [this.osc(this.b.pulse, f, t, end, lp, -5), this.osc(this.b.pulse, f, t, end, lp, 6)]; if (d > .3) this.wobble(o, t, end, 16);
  }
  pluck(m, t, d, v, pan = 0, solo) {
    const c = this.b.ctx, f = hz(m), L = solo ? .5 : .34, g = this.env(t, .003, L, v, pan, .22, solo ? .35 : .12), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(Math.min(7000, f * 7), t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + L * .7); lp.connect(g);
    g.gain.exponentialRampToValueAtTime(.0005, t + L); this.osc('sawtooth', f, t, t + L, this.b.gain(.5, lp)); this.osc('triangle', f, t, t + L, lp);
  }
  pad(notes, t, d) {
    const c = this.b.ctx, end = t + d + .5, lp = c.createBiquadFilter(), g = this.env(t, .35, d, .036, 0, .6); lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1250, t + d * .6); lp.frequency.linearRampToValueAtTime(700, end); lp.connect(g);
    g.gain.setValueAtTime(.036, t + d - .05); g.gain.linearRampToValueAtTime(0, end);
    for (const n of notes) for (const det of [-9, 8]) this.osc('sawtooth', hz(n), t, end, lp, det);
  }
  bassN(m, t, d) {
    const c = this.b.ctx, f = hz(m), end = t + d + .06, g = this.env(t, .008, d, .15), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1300, t); lp.frequency.exponentialRampToValueAtTime(320, t + .2); lp.connect(g);
    g.gain.exponentialRampToValueAtTime(.085, t + d); g.gain.linearRampToValueAtTime(0, end); this.osc('triangle', f, t, end, g); this.osc(this.b.pulse, f, t, end, this.b.gain(.55, lp));
  }
  kick(t, v, to) { const g = this.env(t, .002, .2, v); if (to) { g.disconnect(); g.connect(to); } g.gain.exponentialRampToValueAtTime(.001, t + .2); const o = this.osc('sine', 150, t, t + .22, g); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); }
  snare(t, v) { this.hiss(t, .13, v, 2300, this.bus, .5); this.hiss(t, .1, v * .5, 2300, this.sendH, .5); const g = this.env(t, .001, .08, v * .6); g.gain.exponentialRampToValueAtTime(.001, t + .08); this.osc('triangle', 210, t, t + .09, g); }
  rim(t, v) { const g = this.env(t, .001, .04, v, .3, .3); g.gain.exponentialRampToValueAtTime(.001, t + .045); this.osc('triangle', 1150, t, t + .05, g); this.osc('square', 760, t, t + .03, this.b.gain(.3, g)); }
  hat(t, v, to = this.bus) { this.hiss(t, .045, v, 9000, to, .7); }
  hiss(t, d, v, f, to, q = .8) { const c = this.b.ctx, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.b.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * .4); s.stop(t + d + .01); }
}
