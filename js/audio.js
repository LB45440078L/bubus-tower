// Chip sounds and a small original music-box lullaby, all synthesised.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => { const m = /^([A-G])(#?)(\d)$/.exec(s); return 440 * 2 ** ((N[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
const CHORDS = [['C', 'E', 'G', 'B'], ['A', 'C', 'E', 'G'], ['F', 'A', 'C', 'E'], ['G', 'B', 'D', 'F'], ['E', 'G', 'B', 'D'], ['A', 'C', 'E', 'G'], ['D', 'F', 'A', 'C'], ['G', 'B', 'D', 'F']];
// one string per bar, eight eighth-notes each
const LEAD = ['E5 . G5 . B5 . A5 G5', 'E5 . . D5 C5 . . .', 'A4 . C5 . E5 . D5 C5', 'D5 . . . B4 . D5 .', 'G5 . . F5 E5 . B4 .', 'C5 . E5 . A5 . G5 E5', 'F5 . E5 D5 A4 . C5 .', 'B4 . D5 . G5 . . .'].map(b => b.split(' '));

export class Audio {
  constructor(muted) { this.muted = muted; this.key = 1; this.bpm = 92; this.step = 0; }
  /** Browsers only allow sound after a click or key press. */
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .5; this.out.connect(c.destination);
    this.mus = c.createGain(); this.mus.gain.value = .5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; this.mus.connect(lp).connect(this.out);
    const dl = c.createDelay(1), fb = c.createGain(); dl.delayTime.value = .33; fb.gain.value = .28; lp.connect(dl); dl.connect(fb).connect(dl); fb.connect(this.out);
    const len = c.sampleRate * .5; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextT = c.currentTime + .1; this.timer = setInterval(() => this.tick(), 60);
  }
  sleep(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : .5, this.ctx.currentTime, .02); }
  song(i) { this.key = 2 ** ([0, 2, 5, -2, 3][i] / 12); this.bpm = [92, 98, 88, 104, 100][i]; }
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
  tick() {
    const c = this.ctx, e = 30 / this.bpm;
    if (c.state !== 'running') return;
    if (this.nextT < c.currentTime - .5) this.nextT = c.currentTime + .05;
    while (this.nextT < c.currentTime + .2) {
      const s = this.step++, bar = Math.floor(s / 8) % 8, q = s % 8, part = Math.floor(s / 64) % 3, t = this.nextT, ch = CHORDS[bar], k = this.key;
      if (q === 0 || q === 4) this.tone(note(ch[q ? 2 : 0] + 2) * k * 2, t, e * 3.4, 'triangle', .26, this.mus);
      this.tone(note(ch[[0, 2, 1, 3, 2, 1, 3, 2][q]] + 4) * k, t, e * 1.6, 'triangle', .1, this.mus);
      const n = LEAD[bar][q]; if (part !== 2 && n !== '.') { this.tone(note(n) * k, t, e * 2.6, part ? 'square' : 'sine', part ? .055 : .17, this.mus); this.tone(note(n) * k * 2, t, e * .9, 'sine', .05, this.mus); }
      if (q % 2) this.hiss(t, .03, .03, 7000, this.mus); if (q === 4) this.hiss(t, .09, .05, 2400, this.mus);
      this.nextT += e * (q % 2 ? .9 : 1.1);
    }
  }
  arp(list, d, type = 'square', v = .12) { const t = this.ctx.currentTime; list.forEach((n, i) => this.tone(note(n), t + i * d, d * 2.4, type, v)); }
  play(k) {
    if (!this.ctx || this.muted) return; const t = this.ctx.currentTime;
    switch (k) {
      case 'jump': return this.tone(300, t, .16, 'square', .09, this.out, 640);
      case 'land': return this.hiss(t, .06, .1, 500);
      case 'swing': return this.hiss(t + .06, .12, .14, 1300);
      case 'thump': this.tone(170, t, .13, 'square', .14, this.out, 60); return this.tone(900, t, .07, 'sine', .14, this.out, 1700);
      case 'bonk': this.tone(520, t, .14, 'square', .15, this.out, 180); return this.hiss(t, .06, .2, 900);
      case 'poof': return this.arp(['G5', 'C6'], .06);
      case 'dizzy': return this.arp(['A5', 'F5', 'A5', 'F5'], .06, 'triangle', .2);
      case 'coin': return this.arp(['B5', 'E6'], .055, 'square', .09);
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
      case 'ui': return this.tone(700, t, .05, 'square', .06);
      case 'ok': return this.arp(['E5', 'B5'], .05, 'square', .08);
    }
  }
}
