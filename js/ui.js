// HTML overlay: HUD, menus, toasts. Icons are cut from the sprite sheet.
import { TEXT, PESOS_PER_LIFE, LIVES, BOSS_PESOS, LEVEL_PESOS, STAR_BONUS, FOE_PESOS } from './config.js';

const $ = s => document.querySelector(s);
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export class UI {
  constructor() { this.ic = {}; this.last = {}; }
  async icons() {
    const meta = await fetch('assets/sprites.json').then(r => r.json()), img = new Image(); img.src = 'assets/sprites.png'; await img.decode();
    const cut = (sx, sy, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, sx + x, sy + y, w, h, 0, 0, w, h); return c.toDataURL(); };
    const at = (n, f) => [meta[n][0] + f * 40, meta[n][1]];
    this.ic = { heart: cut(...at('heart', 0), 13, 14, 15, 13), noheart: cut(...at('ui', 0), 13, 14, 15, 13), coin: cut(...at('coin5', 0), 6, 6, 29, 29), coin1: cut(...at('coin1', 0), 6, 6, 29, 29), coin5: cut(...at('coin5', 0), 6, 6, 29, 29), coin10: cut(...at('coin10', 0), 6, 6, 29, 29), coin20: cut(...at('coin20', 0), 6, 6, 29, 29), slime: cut(...at('slime', 0), 4, 10, 33, 30), bat: cut(...at('bat', 1), 1, 4, 39, 30), grump: cut(...at('grump', 0), 4, 6, 33, 34), star: cut(...at('star', 0), 7, 8, 27, 25), nostar: cut(...at('ui', 1), 7, 8, 27, 25), snow: cut(...at('snow', 0), 8, 8, 24, 25) };
    const b = new Image(); b.src = 'assets/bubu.png'; await b.decode();
    const c = document.createElement('canvas'); c.width = 46; c.height = 42; c.getContext('2d').drawImage(b, 31, 16, 46, 42, 0, 0, 46, 42); this.ic.bubu = c.toDataURL();
    $('#me').src = this.ic.bubu;
    const d = new Image(); d.src = 'assets/bear.png'; await d.decode();
    c.getContext('2d').clearRect(0, 0, 46, 42); c.getContext('2d').drawImage(d, 31, 16, 46, 42, 0, 0, 46, 42); this.ic.dudu = c.toDataURL();
    const K = f => { const [x, y, w, h] = meta.king; return cut(x + f * w, y, 3, 2, w - 6, h - 1); };
    this.ic.king = K(0); this.ic.kinglaugh = K(7); this.ic.kingdizzy = K(3); this.ic.shadow = K(6); this.ic.crown = cut(...at('crown', 0), 8, 22, 25, 18);
  }
  img(n, cls = '') { return `<img src="${this.ic[n]}" class="px ${cls}" alt="">`; }
  set(k, v, fn) { if (this.last[k] !== v) { const old = this.last[k]; this.last[k] = v; fn(old); } }

  hud(w, act, r, touch) {
    this.set('lives', w.lives, old => { $('#lives').innerHTML = Array.from({ length: Math.max(LIVES, w.lives) }, (_, i) => this.img(i < w.lives ? 'heart' : 'noheart')).join(''); $('#lives').setAttribute('aria-label', `${w.lives} lives`); if (old > w.lives) this.kick('#lives'); });
    this.set('coins', w.coins + (w.allStars ? ' x' : ''), () => { $('#coins').innerHTML = this.img('coin') + `<b>₱${w.coins}</b>` + (w.allStars ? `<em>x${STAR_BONUS}</em>` : ''); $('#next').style.width = w.coins / LEVEL_PESOS * 100 + '%'; if (w.coins) this.kick('#coins'); });
    this.set('low', w.lives === 1, () => $('#lives').classList.toggle('low', w.lives === 1));
    this.set('stars', w.stars.join(), old => { if (old !== undefined && w.stars.some(Boolean)) this.kick('#stars'); $('#stars').innerHTML = w.stars.map(s => this.img(s ? 'star' : 'nostar')).join(''); });
    this.set('time', clock(w.elapsed), () => { $('#time').textContent = clock(w.elapsed); });
    const pc = y => Math.max(0, Math.min(1, (y + 90) / (w.height + 90))) * 100;
    $('#sea').style.height = pc(w.water) + '%'; $('#me').style.bottom = pc(w.p.y) + '%'; $('#flag').style.bottom = pc(w.check.y) + '%';
    const near = w.waterOn && w.p.y - w.water < 110 && w.p.state === 'play';
    if (w.boss) this.set('boss', w.boss.hp, () => { $('#boss b').textContent = TEXT.boss.name; $('#boss span').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < w.boss.hp ? 'on' : ''}"></i>`).join(''); this.kick('#boss span'); });
    this.set('danger', near, () => document.body.classList.toggle('danger', near));
    this.set('ice', w.frozen > 0 ? Math.ceil(w.frozen) : 0, () => { $('#ice').innerHTML = w.frozen > 0 ? this.img('snow') + `<b>${Math.ceil(w.frozen)}</b>` : ''; });
    const lab = act && { exit: 'Finish!', door: 'Enter', lift: 'Go up' }[act.type];
    this.set('act', lab, () => { $('#act').hidden = !lab; $('#act').innerHTML = lab ? `<i>${touch ? '' : '↑'}</i>${lab}` : ''; $('#tup').classList.toggle('ready', !!lab); });
    if (lab) $('#act').style.top = r.feetY - 84 * r.cssScale + 'px';
  }
  // --- story ---------------------------------------------------------------
  /** Shows a line of dialogue, letters still hidden. No speaker: the storyteller. */
  talk(who, text) {
    const e = $('#talk'), b = $('.box'); if (who === null && !text) { e.hidden = true; return; }
    e.hidden = false; b.className = 'box ' + (who || 'told') + (/infinitely/.test(text) ? ' love' : ''); this.text = text;
    if (who) { b.querySelector('img').src = this.ic[who]; b.querySelector('b').textContent = TEXT.names[who]; } this.typed(0); $('#more').focus({ preventScroll: true });
  }
  typed(n) { const [a, r] = document.querySelectorAll('.box p span'); a.textContent = this.text.slice(0, n); r.textContent = this.text.slice(n); $('#more').classList.toggle('ready', n >= this.text.length); }
  /** Fight the King for more pesos, or go home? */
  offer(save) {
    this.show(`<div class="panel"><h2>One more fight?</h2><div class="duel">${this.img('bubu')}<b>VS</b>${this.img('king')}</div>
      <p>${save.boss ? `His ₱${BOSS_PESOS} are already yours, but he would love a rematch.` : `Beat King Poopington and win an extra <b>₱${BOSS_PESOS}</b>. You keep everything you have, even if you lose.`}</p>
      <button class="btn" data-do="boss" data-first>Fight the King!</button><button class="btn soft" data-do="home">Go home with Dudu</button></div>`);
  }
  victory(save, first, time, beep) {
    this.show(`<div class="panel slim low"><h2>Long live Bubu!</h2><p class="stats"><span>${this.img('coin20')}<b id="tally">₱0</b></span><span>${clock(time)}${save.boss.time === time ? ' best!' : ''}</span></p>
      <p class="hint">${first ? 'The crown is yours. Bubu now wears it in every tower.' : 'The King learned nothing. Again.'}</p><button class="btn" data-do="home" data-first>Go home with Dudu</button></div>`, 'soft');
    this.count(0, first ? BOSS_PESOS : 0, 500, beep); if (!first) $('#tally').textContent = 'Glory!';
  }
  kick(s) { const e = $(s); e.classList.remove('kick'); void e.offsetWidth; e.classList.add('kick'); }
  /** Name card at the start of a climb. */
  banner(i) {
    const t = TEXT.towers[i] || TEXT.boss, e = $('#banner'); e.innerHTML = `<small>${TEXT.towers[i] ? 'Tower ' + (i + 1) : 'Royal rumble'}</small><b>${esc(t.name)}</b><span>${esc(t.sub)}</span>`;
    e.className = ''; void e.offsetWidth; e.className = 'go';
  }
  toast(t, cls = '') { const e = $('#toast'); e.textContent = t; e.className = 'show ' + cls; clearTimeout(this.tt); this.tt = setTimeout(() => { e.className = ''; }, 3400); }
  show(html, cls = '') {
    const m = $('#menu'); m.innerHTML = html; m.className = 'open ' + cls;
    (m.querySelector('[data-first]') || m.querySelector('button:not([disabled])'))?.focus({ preventScroll: true });
  }
  hide() { $('#menu').className = ''; $('#menu').innerHTML = ''; document.activeElement?.blur?.(); }
  playing(on) { document.body.classList.toggle('playing', on); }

  title(save) {
    const again = save.unlocked || save.run;
    this.show(`<div class="title"><h1>${esc(TEXT.title)}</h1><p class="tag">${esc(TEXT.tagline)}</p>
      <button class="btn big" data-do="${again ? 'select' : 'start'}" data-first>${again ? 'Continue' : 'Play'}</button>
      <div class="row"><button class="btn soft" data-do="help">How to play</button><button class="btn soft" data-do="coins">How coins work</button><button class="btn soft" data-do="sound">Settings</button></div></div>`, 'bare');
  }
  /** Two volume rows and the mute switch; shared by the sound and pause panels. */
  mixer(save) {
    return `<div class="mixer">${[['music', 'Music'], ['sfx', 'Effects']].map(([k, n]) => `<button class="vol" data-do="vol" data-vol="${k}" aria-label="${n} volume ${save[k]} of 5"><span>${n}</span><span class="pips">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= save[k] && !save.mute ? 'on' : ''}" data-pip="${i}"></i>`).join('')}</span></button>`).join('')}
      <button class="vol" data-do="mute"><span>Everything</span><span>${save.mute ? 'Muted' : 'On'}</span></button>
      <button class="vol" data-do="gentle"><span>Gentle mode<small>slower sea, calmer boss</small></span><span>${save.gentle ? 'On' : 'Off'}</span></button>${document.documentElement.requestFullscreen ? `<button class="vol" data-do="full"><span>Full screen</span><span>${document.fullscreenElement ? 'On' : 'Off'}</span></button>` : ''}</div>`;
  }
  sound(save) { this.show(`<div class="panel slim"><h2>Settings</h2>${this.mixer(save)}<button class="btn" data-do="title">Done</button></div>`); }
  select(save) {
    const all = Object.values(save.best).reduce((s, b) => s + (b.pesos || 0), 0) + (save.boss ? BOSS_PESOS : 0), max = LEVEL_PESOS * STAR_BONUS, r = save.run;
    this.show(`<div class="panel wide"><h2>Choose a tower</h2><p class="purse">${this.img('coin')}<span>Bubu's savings: ₱${all} of ₱${max * TEXT.towers.length + (save.best[4] ? BOSS_PESOS : 0)}</span></p>${r ? `<button class="btn" data-do="carry" data-first>Carry on in ${esc(TEXT.towers[r.level].name)} (₱${r.coins}, ${Math.round(r.up * 100)}% up)</button>` : ''}<div class="cards">${TEXT.towers.map((t, i) => {
      const b = save.best[i], open = i <= save.unlocked;
      return `<button class="card t${i + 1}" data-do="play" data-i="${i}" ${open ? '' : 'disabled'} ${i === Math.min(save.unlocked, 4) ? 'data-first' : ''}><span class="mini"></span><b>${esc(t.name)}</b><small>${open ? esc(t.sub) : 'Locked'}</small>
        <span class="stars">${[0, 1, 2].map(s => this.img(b?.stars?.[s] ? 'star' : 'nostar')).join('')}</span><small>${b ? `₱${b.pesos || 0} of ₱${max}<br>${clock(b.time)}` : open ? 'Not climbed yet' : '&nbsp;'}</small></button>`;
    }).join('')}</div><div class="row">${save.best[4] ? `<button class="btn soft" data-do="boss">Fight the King${save.boss ? '' : ` (+₱${BOSS_PESOS})`}</button>` : ''}<button class="btn soft" data-do="story">Watch the story</button><button class="btn soft" data-do="title">Back</button></div></div>`);
  }
  help(back, touch) {
    const key = (k, t) => `<kbd>${touch ? t : k}</kbd>`;
    this.show(`<div class="panel"><h2>How to play</h2><p>Climb to the glowing door before the sea catches you.</p>
      <dl class="keys"><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>Move</dd><dt>${key('Space', 'JUMP')}</dt><dd>Jump. Hold it to jump higher</dd><dt>${key('X', 'BONK')}</dt><dd>Swing the hammer</dd><dt><kbd>↑</kbd></dt><dd>Doors and lifts</dd>${touch ? '' : '<dt><kbd>Esc</kbd></dt><dd>Pause</dd>'}</dl>
      <ul class="tips"><li>${this.img('heart')} Five lives. Every ₱${PESOS_PER_LIFE} buys another.</li><li>${this.img('star')} Three stars hide in every tower. Find all 3 to double your pesos.</li><li>${this.img('snow')} Snowflakes freeze the sea for a while.</li></ul>
      <button class="btn" data-do="${back}">Got it</button></div>`);
  }
  coins() {
    const row = (icon, name, v) => `<li>${this.img(icon)}<span>${name}</span><b>₱${v}</b></li>`;
    this.show(`<div class="panel"><h2>How coins work</h2><p>Every tower holds exactly <b>₱${LEVEL_PESOS}</b> in Philippine pesos.</p>
      <div class="price"><ul>${[1, 5, 10, 20].map(v => row('coin' + v, 'Coin', v)).join('')}</ul><ul>${row('slime', 'Slime', FOE_PESOS.slime)}${row('bat', 'Bat', FOE_PESOS.bat)}${row('grump', 'Horned slime', FOE_PESOS.grump)}</ul></div>
      <div class="deal"><span class="stars">${this.img('star').repeat(3)}</span><p>Find all 3 stars in one climb and your pesos <b>double</b>, up to <b>₱${LEVEL_PESOS * STAR_BONUS}</b>.</p></div>
      <ul class="tips"><li>${this.img('heart')} Every ₱${PESOS_PER_LIFE} you pick up also gives an extra life.</li><li>${this.img('coin20')} Hard to reach coins are worth more.</li><li>${this.img('crown')} A secret ₱${BOSS_PESOS} waits after the last tower.</li></ul>
      <button class="btn" data-do="title" data-first>Got it</button></div>`);
  }
  pause(save, w) {
    if (w.boss) return this.show(`<div class="panel slim"><h2>Paused</h2><p class="stats"><span>${this.img('heart')}${w.lives}</span><span>${this.img('king')}${w.boss.hp} of 9</span></p><button class="btn" data-do="resume" data-first>Resume</button>${this.mixer(save)}<button class="btn soft" data-do="boss">Restart fight</button><button class="btn soft" data-do="select">Leave the roof</button></div>`);
    this.show(`<div class="panel slim"><h2>Paused</h2><p class="stats"><span>${this.img('coin')}₱${w.coins}</span><span>${this.img('heart')}${w.lives}</span><span>${Math.round(Math.min(1, Math.max(0, w.p.y / w.height)) * 100)}% up</span></p><button class="btn" data-do="resume" data-first>Resume</button>${this.mixer(save)}<button class="btn soft" data-do="restart">Restart tower</button><button class="btn soft" data-do="select">Leave tower</button><p class="hint">Saved. You can carry on later from your last checkpoint.</p></div>`);
  }
  over(w) {
    if (w.boss) return this.show(`<div class="panel slim"><h2>Oh, poop!</h2><div class="duel">${this.img('kinglaugh')}</div><p>${w.boss.phase > 1 ? `You reached round ${w.boss.phase} of 3, and you can start again from there.` : 'He is laughing at you. Wipe that grin off!'}</p><button class="btn" data-do="rematch" data-first>Try again</button><button class="btn soft" data-do="home">Go home with Dudu</button></div>`);
    this.show(`<div class="panel slim"><h2>Splash!</h2><p>Bubu needs a towel and another try. You climbed ${Math.round(Math.min(1, Math.max(0, w.check.y / w.height)) * 100)}% of the tower.</p><button class="btn" data-do="restart" data-first>Try again</button><button class="btn soft" data-do="select">Choose a tower</button></div>`);
  }
  clear(w, best, last, beep) {
    this.show(`<div class="panel slim low"><h2>Tower cleared!</h2><div class="stars huge">${w.stars.map((s, i) => `<span class="slot">${this.img('nostar')}${s ? this.img('star', 'pop d' + i) : ''}</span>`).join('')}</div>
      <p class="stats"><span>${this.img('coin')}<b id="tally">₱0</b><em id="twice" hidden>x${STAR_BONUS}</em></span><span>${this.img('heart')}${w.lives}</span><span>${clock(w.elapsed)}${best ? ' best!' : ''}</span></p>
      <p class="hint">${w.allStars ? 'All 3 stars: pesos doubled!' : `Find all 3 stars to double your pesos`}</p>
      ${TEXT.notes[w.index] ? `<div class="note">${this.img('dudu')}<p>${esc(TEXT.notes[w.index])}</p></div>` : ''}
      <button class="btn" data-do="${last ? 'challenge' : 'next'}" data-first>${last ? 'Continue' : 'Next tower'}</button><button class="btn soft" data-do="select">All towers</button></div>`, 'soft');
    // stars drop in one by one, then the pesos are counted
    const alive = () => $('#tally'); w.stars.forEach((s, i) => s && setTimeout(() => alive() && beep('reveal'), 350 + i * 280));
    this.count(0, w.coins, 1150, beep, () => w.allStars && w.coins && setTimeout(() => { if (!alive()) return; $('#twice').hidden = false; beep('double'); this.count(w.coins, w.pesos, 500, beep); }, 350));
  }
  /** Counts pesos up in #tally. */
  count(from, to, wait, beep, then) {
    const t0 = performance.now() + wait, dur = Math.min(1200, 250 + (to - from) * 6); let shown = from, beat = 0;
    const go = () => { const e = $('#tally'); if (!e) return; const now = performance.now(), n = Math.round(from + (to - from) * Math.min(1, Math.max(0, (now - t0) / dur))); if (n !== shown) { shown = n; e.textContent = '₱' + n; if (now - beat > 45) { beat = now; beep('tally'); } } if (n < to) requestAnimationFrame(go); else then?.(); };
    go();
  }
  ending() {
    this.show(`<div class="panel slim love low"><div class="duel">${this.img('bubu')}${this.img('heart')}${this.img('dudu')}</div><h2>${esc(TEXT.endingTitle)}</h2><p>${esc(TEXT.endingMessage).replace(/\n/g, '<br>')}</p><button class="btn" data-do="select" data-first>Back to the towers</button></div>`, 'soft');
  }
}
