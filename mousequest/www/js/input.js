// Unified input: keyboard, on-screen touch controls and gamepads all map to
// the same named actions. Game code only asks input.held('jump') / input.pressed('jump').
// input.device remembers what was used last ('keys', 'pad' or 'touch') so the
// game can show the matching button names (input.label('jump') -> 'H' / 'A' / 'JUMP').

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

// Standard gamepad layout (Xbox names; on PlayStation A=Cross, B=Circle,
// X=Square, Y=Triangle; on Nintendo the face buttons are mirrored):
//   A jump   X attack   Y cast spell   B switch spell / close menus
//   LB RB LT RT  belt slots 1-4      Back/Select backpack   Start pause
//   d-pad or left stick  move        R3 (right stick click) mute
const PAD_BUTTONS = {
  0: ['jump'],
  1: ['spell', 'back'],
  2: ['action'],
  3: ['magic'],
  4: ['belt1'],
  5: ['belt2'],
  6: ['belt3'],
  7: ['belt4'],
  8: ['bag'],
  9: ['start'],
  11: ['mute'],
  12: ['up'],
  13: ['down'],
  14: ['left'],
  15: ['right'],
};

const STICK_X = 0.4; // left stick: how far to push for left / right
const STICK_Y = 0.6; // up / down need a firmer push, so walking doesn't duck

// Button names shown in on-screen prompts, per input device
const LABELS = {
  keys: { jump: 'H', action: 'N', magic: 'J', spell: 'K', bag: 'I', start: 'ENTER', back: 'I', belt: '1-4', move: 'ARROWS', pause: 'P' },
  pad: { jump: 'A', action: 'X', magic: 'Y', spell: 'B', bag: 'BACK', start: 'START', back: 'B', belt: 'LB RB LT RT', move: 'STICK', pause: 'START' },
  touch: { jump: 'JUMP', action: 'HIT', magic: 'MAGIC', spell: 'TAP BOX', bag: 'BAG', start: 'II', back: 'BAG', belt: 'TAP', move: 'PAD', pause: 'II' },
};

export class Input {
  constructor() {
    this.keys = {};    // keyboard held state
    this.touch = {};   // touch held state
    this.pad = {};     // gamepad held state
    this.just = {};    // pressed since the last simulation step
    this.device = 'keys';
    this.pads = 0;     // number of connected gamepads
    this.onAnyInput = null;    // () => void, e.g. unlock audio
    this.onDevice = null;      // (device) => void when the device in use changes
    this.onPadChange = null;   // (connected: boolean, name) => void

    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      if (!e.repeat && !this.keys[a]) this.just[a] = true;
      this.keys[a] = true;
      this._use('keys');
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
    window.addEventListener('gamepadconnected', (e) => {
      this.pads++;
      if (this.onPadChange) this.onPadChange(true, e.gamepad.id);
    });
    window.addEventListener('gamepaddisconnected', (e) => {
      this.pads = Math.max(0, this.pads - 1);
      this.pad = {};
      if (this.onPadChange) this.onPadChange(false, e.gamepad.id);
    });
  }

  _use(device) {
    if (this.device !== device) {
      this.device = device;
      if (this.onDevice) this.onDevice(device);
    }
    if (this.onAnyInput) this.onAnyInput();
  }

  held(a) {
    return !!(this.keys[a] || this.touch[a] || this.pad[a]);
  }

  pressed(a) {
    return !!this.just[a];
  }

  // Name of the button for an action on the device used last, e.g. 'H' or 'A'
  label(a) {
    return (LABELS[this.device] || LABELS.keys)[a] || a.toUpperCase();
  }

  // Replace {action} tokens in a text with button names: '{jump}: ENTER' -> 'A: ENTER'
  fmt(text) {
    return text.replace(/\{(\w+)\}/g, (_, a) => this.label(a));
  }

  setTouch(a, on) {
    if (on && !this.touch[a]) this.just[a] = true;
    this.touch[a] = on;
    if (on) this._use('touch');
  }

  // Read every connected gamepad once per frame and merge them, so it doesn't
  // matter which slot the browser gives the controller.
  pollGamepad() {
    const list = navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
    const next = {};
    let any = false;
    for (const gp of list) {
      if (!gp || !gp.connected) continue;
      const btn = (i) => {
        const b = gp.buttons[i];
        return !!b && (b.pressed || b.value > 0.5);
      };
      for (const [i, actions] of Object.entries(PAD_BUTTONS)) {
        if (btn(+i)) for (const a of actions) next[a] = any = true;
      }
      const ax = gp.axes[0] || 0;
      const ay = gp.axes[1] || 0;
      if (ax < -STICK_X) next.left = any = true;
      if (ax > STICK_X) next.right = any = true;
      if (ay < -STICK_Y) next.up = any = true;
      if (ay > STICK_Y) next.down = any = true;
      // Controllers without the standard mapping often report the d-pad as axes 6/7
      if (gp.mapping !== 'standard' && gp.axes.length >= 8) {
        if (gp.axes[6] < -0.5) next.left = any = true;
        if (gp.axes[6] > 0.5) next.right = any = true;
        if (gp.axes[7] < -0.5) next.up = any = true;
        if (gp.axes[7] > 0.5) next.down = any = true;
      }
    }
    let fresh = false;
    for (const a of Object.keys(next)) {
      if (!this.pad[a]) {
        this.just[a] = true;
        fresh = true;
      }
    }
    this.pad = next;
    if (any && fresh) this._use('pad');
  }

  // Shake the controller, if it can (strength 0-1, duration in ms)
  rumble(strength = 0.5, ms = 150) {
    if (!navigator.getGamepads) return;
    for (const gp of Array.from(navigator.getGamepads() || [])) {
      const act = gp && gp.vibrationActuator;
      if (!act || !act.playEffect) continue;
      act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: Math.min(1, strength * 1.5) }).catch(() => {});
    }
  }

  endStep() {
    this.just = {};
  }
}
