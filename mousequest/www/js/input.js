// Unified input: keyboard, on-screen touch controls and gamepads all map to
// the same named actions. Game code only asks input.held('jump') / input.pressed('jump').

const KEYMAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyH: 'jump',
  KeyN: 'action',
  KeyJ: 'magic',
  KeyK: 'spell',
  KeyI: 'bag',
  KeyB: 'bag',
  Digit1: 'belt1',
  Digit2: 'belt2',
  Digit3: 'belt3',
  Digit4: 'belt4',
  Enter: 'start',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
};

export class Input {
  constructor() {
    this.keys = {};    // keyboard held state
    this.touch = {};   // touch held state
    this.pad = {};     // gamepad held state
    this.just = {};    // pressed since the last simulation step
    this.onAnyInput = null;

    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      if (!e.repeat && !this.keys[a]) this.just[a] = true;
      this.keys[a] = true;
      this._notify();
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      this.keys[a] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
      this.touch = {};
    });
  }

  _notify() {
    if (this.onAnyInput) this.onAnyInput();
  }

  held(a) {
    return !!(this.keys[a] || this.touch[a] || this.pad[a]);
  }

  pressed(a) {
    return !!this.just[a];
  }

  setTouch(a, on) {
    if (on && !this.touch[a]) this.just[a] = true;
    this.touch[a] = on;
    if (on) this._notify();
  }

  // Standard gamepad mapping: A = jump, X/B = action, Y = magic, Back/Select = bag,
  // LB/RB = belt 1/2, LT/RT = switch spell, d-pad / left stick = move, Start = pause.
  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = Array.from(pads || []).find((p) => p && p.connected);
    const next = {};
    if (gp) {
      const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
      const ax = gp.axes[0] || 0;
      const ay = gp.axes[1] || 0;
      next.left = b(14) || ax < -0.4;
      next.right = b(15) || ax > 0.4;
      next.up = b(12) || ay < -0.6;
      next.down = b(13) || ay > 0.6;
      next.jump = b(0);
      next.action = b(2) || b(1);
      next.start = b(9);
      next.magic = b(3);
      next.spell = b(7) || b(6);
      next.bag = b(8);
      next.belt1 = b(4);
      next.belt2 = b(5);
    }
    for (const a of Object.keys(next)) {
      if (next[a] && !this.pad[a]) this.just[a] = true;
    }
    this.pad = next;
  }

  endStep() {
    this.just = {};
  }
}
