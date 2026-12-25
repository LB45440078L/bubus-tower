// Volume, sound effects and the current song. The band itself is in music.js.
import { Band, Song } from './music.js';
import { SONGS, players } from './songs.js';

const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };

export class Audio {
  /** opt: { mute, music: 0..5, sfx: 0..5 } (the save object, read live) */
  constructor(opt) { this.opt = opt; this.want = 'title'; this.streak = 0; this.lastCoin = 0; }
  /** Browsers only allow sound after a click or key press. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C({ latencyHint: 'interactive' });
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -14; glue.ratio.value = 3.5; glue.attack.value = .006; glue.release.value = .18;
    this.master = c.createGain(); this.master.connect(glue).connect(c.destination);
    this.out = c.createGain(); this.out.connect(this.master); this.mus = c.createGain(); this.mus.connect(this.master);
    const len = c.sampleRate * .5; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.band = new Band(c, this.mus); this.levels(true); this.song(this.want);
    this.timer = setInterval(() => { if (c.state !== 'running' || !this.cur) return; if (this.cur.t < c.currentTime) this.cur.t = c.currentTime + .05; this.cur.fill(c.currentTime + .28); }, 70);
  }
  levels(now) {
    if (!this.ctx) return; const o = this.opt, t = this.ctx.currentTime, set = (g, v) => (now ? g.gain.setValueAtTime(v, t) : g.gain.setTargetAtTime(v, t, .03));
    set(this.master, o.mute ? 0 : 1); set(this.mus, (o.music / 5) ** 1.6 * 1.4); set(this.out, (o.sfx / 5) ** 1.6 * 1.7);
  }
  sleep(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  /** Switch songs. The players are fetched first; the others follow quietly in the background. */
  async song(id) {
    this.want = id; if (!this.ctx || this.cur?.id === id && !this.cur.done) return;
    this.cur?.stop(this.ctx.currentTime); this.cur = null;
    try { await this.band.need(players(id)); } catch { return; }          // no connection: play on without music
    if (this.want !== id || this.cur) return;
    this.cur = new Song(this.band, id, this.ctx.currentTime + .12);
    if (!this.ahead) { this.ahead = true; for (const k in SONGS) await this.band.need(players(k)).catch(() => {}); }
  }
  danger(on) { this.cur?.danger(on); }
  muffle(on) { if (this.band) this.band.tone.frequency.setTargetAtTime(on ? 520 : 15000, this.ctx.currentTime, .12); }
  tone(f, t, d, type, v, to = this.out, slide = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g).connect(to); o.start(t); o.stop(t + d + .02);
  }
  hiss(t, d, v, f = 1800, to = this.out) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(to); s.start(t); s.stop(t + d);
  }
  /** Air leaving a king: a wobbling reed with some breath in it. */
  puff(t, d, v) {
    const c = this.ctx, o = c.createOscillator(), w = c.createOscillator(), wg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.linearRampToValueAtTime(d > 1 ? 210 : 80, t + d);
    w.frequency.value = 23; wg.gain.value = 26; w.connect(wg).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(f).connect(g).connect(this.out); for (const x of [o, w]) { x.start(t); x.stop(t + d); } this.hiss(t, d, v * .6, 500);
  }
  arp(list, d, type = 'square', v = .12) { const t = this.ctx.currentTime; list.forEach((n, i) => this.tone(note(n), t + i * d, d * 2.4, type, v)); }
  play(k, n = 0) {
    if (!this.ctx || this.opt.mute || !this.opt.sfx) return; const t = this.ctx.currentTime;
    switch (k) {
      case 'jump': return this.tone(300, t, .16, 'square', .09, this.out, 640);
      case 'land': return this.hiss(t, .06, .1, 500);
      case 'swing': return this.hiss(t + .06, .12, .14, 1300);
      case 'thump': this.tone(170, t, .13, 'square', .14, this.out, 60); return this.tone(900, t, .07, 'sine', .14, this.out, 1700);
      case 'bonk': this.tone(520, t, .14, 'square', .15, this.out, 180); return this.hiss(t, .06, .2, 900);
      case 'poof': return this.arp(['G5', 'C6'], .06);
      case 'dizzy': return this.arp(['A5', 'F5', 'A5', 'F5'], .06, 'triangle', .2);
      case 'coin': {                       // coins in a row climb a scale
        this.streak = t - this.lastCoin < .9 ? Math.min(this.streak + 1, 9) : 0; this.lastCoin = t;
        const f = note('B5') * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16][this.streak] / 12 - .25);
        this.tone(f, t, .09, 'square', .07); this.tone(f * 1.335, t + .06, .3, 'square', .08); if (n >= 10) this.arp(n >= 20 ? ['E6', 'G6', 'B6', 'E7'] : ['G6', 'B6'], .055, 'triangle', .12);
        return this.tone(f * 2.67, t + .06, .22, 'sine', .07);
      }
      case 'double': return this.arp(['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], .07, 'triangle', .22);
      case 'tally': return this.tone(1250, t, .04, 'square', .05);
      case 'reveal': return this.arp(['C6', 'G6', 'C7'], .05, 'triangle', .22);
      case 'step': return this.hiss(t, .03, .035, 900);
      case 'heart': case 'life': return this.arp(['C5', 'E5', 'G5', 'C6'], .07, 'triangle', .26);
      case 'star': return this.arp(['G5', 'B5', 'D6', 'G6', 'B6'], .06, 'triangle', .26);
      case 'shield': case 'snow': return this.arp(['E5', 'A5', 'C6'], .07, 'sine', .28);
      case 'check': return this.arp(['F5', 'A5', 'C6'], .09, 'triangle', .24);
      case 'spring': return this.tone(180, t, .32, 'triangle', .32, this.out, 900);
      case 'boing': return this.tone(130, t, .1, 'triangle', .12, this.out, 210);
      case 'crack': return this.hiss(t, .1, .16, 700);
      case 'crumble': this.hiss(t, .3, .22, 380); return;
      case 'lift': return this.tone(150, t, .4, 'triangle', .22, this.out, 330);
      case 'clunk': return this.tone(120, t, .08, 'square', .1);
      case 'door': this.tone(220, t, .12, 'triangle', .22, this.out, 150); return this.hiss(t + .05, .12, .1, 500);
      case 'hurt': return this.tone(460, t, .26, 'sawtooth', .13, this.out, 130);
      case 'pop': return this.tone(500, t, .1, 'sine', .3, this.out, 1500);
      case 'ko': return this.arp(['G5', 'D#5', 'C5', 'G4'], .1, 'square', .12);
      case 'splash': this.hiss(t, .45, .4, 700); return this.tone(380, t, .4, 'sine', .2, this.out, 90);
      case 'flood': this.tone(110, t, .8, 'triangle', .3, this.out, 170); return this.hiss(t, .8, .18, 420);
      case 'over': return this.arp(['E5', 'C5', 'A4', 'E4'], .2, 'triangle', .26);
      case 'win': return this.arp(['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'], .11, 'square', .11);
      case 'blip': return this.tone([150, 330, 392, 587][n] * (1 + Math.random() * .06), t, .045, n ? 'triangle' : 'square', n ? .13 : .06);
      case 'rumble': this.hiss(t, 1.1, .4, 130); return this.tone(52, t, 1.1, 'triangle', .4, this.out, 38);
      case 'slam': this.hiss(t, .22, .4, 260); return this.tone(130, t, .26, 'triangle', .5, this.out, 42);
      case 'ready': return this.tone(180, t, .28, 'triangle', .16, this.out, 110);
      case 'leap': return this.tone(120, t, .4, 'triangle', .26, this.out, 460);
      case 'oink': case 'snort': this.tone(310, t, .07, 'sawtooth', .07, this.out, 480); return this.tone(420, t + .09, .1, 'sawtooth', .07, this.out, 250);
      case 'squeal': this.hiss(t, .06, .2, 900); return this.tone(620, t, .3, 'sawtooth', .09, this.out, 1500);
      case 'bop': this.tone(300, t, .18, 'square', .13, this.out, 90); return this.hiss(t, .1, .24, 600);
      case 'clang': this.tone(1320, t, .16, 'square', .05); return this.tone(1980, t, .22, 'sine', .12);
      case 'lob': return this.tone(260, t, .3, 'sine', .16, this.out, 620);
      case 'plop': this.hiss(t, .09, .22, 420); return this.tone(210, t, .12, 'sine', .28, this.out, 70);
      case 'spin': return this.hiss(t, 1.2, .16, 700);
      case 'gift': return this.arp(['E6', 'G6', 'C7'], .06, 'sine', .16);
      case 'love': return this.arp(['C5', 'E5', 'G5', 'B5', 'E6'], .06, 'triangle', .24);
      case 'lovehit': this.arp(['G5', 'C6', 'E6', 'G6', 'C7'], .05, 'triangle', .24); return this.hiss(t, .2, .3, 900);
      case 'mad': this.tone(95, t, .7, 'sawtooth', .16, this.out, 62); return this.hiss(t, .6, .26, 240);
      case 'puff': return this.puff(t, .12, .16);
      case 'pfft': return this.puff(t, 2.6, .2);
      case 'ui': return this.tone(700, t, .05, 'square', .06);
      case 'ok': return this.arp(['E5', 'B5'], .05, 'square', .08);
    }
  }
}
