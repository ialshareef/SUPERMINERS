// Turns keys and touches into one { dir, action } per step of the mine.
// The action button works two ways: hold it and press a direction, or tap it
// once and then press a direction (easier with one thumb).
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  Numpad4: 'left', Numpad6: 'right', Numpad8: 'up', Numpad2: 'down', // as on a phone keypad
  Digit4: 'left', Digit6: 'right', Digit2: 'up', Digit8: 'down',
};
const ACTION = ['Space', 'Enter', 'Digit5', 'Numpad5', 'ControlLeft'];

export class Input {
  constructor({ pad, action, active, onArm }) {
    this.onArm = onArm;
    this.reset();
    const keyName = (e) => KEYS[e.code] || (ACTION.includes(e.code) ? 'action' : null);
    addEventListener('keydown', (e) => {
      const name = keyName(e);
      if (!name || !active() || e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (name === 'action') this.actionDown(); else this.press(name);
    });
    addEventListener('keyup', (e) => {
      const name = keyName(e);
      if (name === 'action') this.actionUp(); else if (name) this.release(name);
    });
    addEventListener('blur', () => this.reset());

    // Direction pad: one finger can slide between directions without lifting.
    let finger = null, padDir = null;
    const steer = (e) => {
      const box = pad.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
      if (Math.hypot(x, y) < box.width * .1) return;
      const dir = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
      if (dir === padDir) return;
      if (padDir) this.release(padDir);
      padDir = dir;
      pad.dataset.dir = dir;
      this.press(dir);
    };
    const lift = (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      if (padDir) this.release(padDir);
      padDir = null;
      delete pad.dataset.dir;
    };
    pad.addEventListener('pointerdown', (e) => {
      if (finger !== null) return;
      e.preventDefault();
      finger = e.pointerId;
      try { pad.setPointerCapture(finger); } catch { /* pointer already gone */ }
      steer(e);
    });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === finger) steer(e); });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(end, lift);

    action.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { action.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      this.actionDown();
    });
    for (const end of ['pointerup', 'pointercancel']) action.addEventListener(end, () => this.actionUp());
    for (const el of [pad, action]) el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  reset() {
    this.held = [];
    this.tapped = null;   // pressed since the last step, even if already released
    this.blocked = null;  // direction used by the action button: no walking until released
    this.actionHeld = this.used = this.wasArmed = false;
    this.arm(false);
  }

  arm(on) {
    if (this.armed === on) return;
    this.armed = on;
    this.onArm?.(on);
  }
  press(dir) {
    this.held = [...this.held.filter((d) => d !== dir), dir];
    this.tapped = dir;
    this.blocked = null;
  }
  release(dir) {
    this.held = this.held.filter((d) => d !== dir);
    if (this.blocked === dir) this.blocked = null;
  }
  actionDown() {
    this.wasArmed = this.armed;
    this.actionHeld = true;
    this.used = false;
    this.arm(true);
  }
  actionUp() {
    if (!this.actionHeld) return;
    this.actionHeld = false;
    if (this.used || this.wasArmed) this.arm(false);
  }

  /** Called once per step. */
  sample() {
    const dir = this.tapped ?? this.held.at(-1) ?? null;
    this.tapped = null;
    if (!dir) return { dir: null, action: false };
    if (this.actionHeld || this.armed) {
      this.used = true;
      if (!this.actionHeld) this.arm(false);
      this.blocked = this.held.includes(dir) ? dir : null;
      return { dir, action: true };
    }
    return dir === this.blocked ? { dir: null, action: false } : { dir, action: false };
  }
}
