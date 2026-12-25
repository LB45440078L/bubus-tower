// Keyboard, touch and gamepad, merged into one state object.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', KeyE: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyZ: 'jump', KeyK: 'jump', KeyX: 'attack', KeyJ: 'attack', KeyF: 'attack',
  Escape: 'pause', KeyP: 'pause', KeyM: 'mute',
};
export class Input {
  constructor(onAny) {
    this.held = {}; this.edge = {}; this.pad = {}; this.touch = false;
    addEventListener('keydown', e => {
      const k = KEYS[e.code]; onAny();
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;      // leave browser shortcuts alone
      const onButton = document.activeElement?.tagName === 'BUTTON';
      if (e.code.startsWith('Arrow') || (e.code === 'Space' && !onButton)) e.preventDefault();
      if (!e.repeat) { this.held[k] = true; this.edge[k] = true; }
    });
    addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) this.held[k] = false; });
    addEventListener('blur', () => { this.held = {}; });
    addEventListener('pointerdown', e => { onAny(); if (e.pointerType === 'touch') this.useTouch(); });
    if (matchMedia('(pointer: coarse)').matches) this.useTouch();
    for (const b of document.querySelectorAll('#touch [data-k]')) {
      const k = b.dataset.k, up = () => { this.held[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.releasePointerCapture?.(e.pointerId); this.held[k] = this.edge[k] = true; b.classList.add('on'); });
      // sliding a thumb from left to right should work without lifting it
      b.addEventListener('pointerenter', e => { if (e.buttons && (k === 'left' || k === 'right')) { this.held[k] = true; b.classList.add('on'); } });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  useTouch() { this.touch = true; document.body.classList.add('touch'); }
  poll() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); this.axis = 0; if (!g) return;
    const ax = g.axes[0] || 0, b = i => !!g.buttons[i]?.pressed;
    const now = { left: b(14) || ax < -.4, right: b(15) || ax > .4, up: b(12) || b(3), down: b(13) || (g.axes[1] || 0) > .6, jump: b(0), attack: b(2) || b(1), pause: b(9), on: true };
    for (const k in now) if (k !== 'on') { if (now[k] && !this.pad[k]) { this.edge[k] = true; this.held[k] = true; } if (!now[k] && this.pad[k]) this.held[k] = false; }
    this.pad = now;
  }
  take(k) { const v = this.edge[k]; this.edge[k] = false; return !!v; }
  clear() { this.edge = {}; }
  /** Snapshot for one physics step; presses are reported exactly once. */
  step() {
    const h = this.held;
    return { x: (h.right ? 1 : 0) - (h.left ? 1 : 0), jump: !!(h.jump || h.up), jumpPressed: this.take('jump'), upPressed: this.take('up'), downPressed: this.take('down'), attackPressed: this.take('attack') };
  }
}
