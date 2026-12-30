// Tiny chiptune-style sound effects generated with WebAudio (no audio files needed).

let ac = null;
let muted = false;

export function unlockAudio() {
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
  } catch (_) {
    /* audio not available */
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone({ freq = 440, to = null, dur = 0.1, type = 'square', vol = 0.07, delay = 0 }) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur = 0.15, vol = 0.1, delay = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  const g = ac.createGain();
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(g).connect(ac.destination);
  src.start(t);
}

const seq = (notes, step, opts = {}) =>
  notes.forEach((f, i) => tone({ freq: f, dur: step * 1.1, delay: i * step, ...opts }));

export const sfx = {
  jump: () => tone({ freq: 240, to: 620, dur: 0.14, vol: 0.05 }),
  stab: () => tone({ freq: 1200, to: 400, dur: 0.06, type: 'sawtooth', vol: 0.035 }),
  spin: () => {
    tone({ freq: 300, to: 900, dur: 0.09, type: 'triangle', vol: 0.06 });
    tone({ freq: 300, to: 900, dur: 0.09, type: 'triangle', vol: 0.05, delay: 0.1 });
  },
  item: () => seq([523, 659, 784, 1047, 1319, 1568], 0.08, { vol: 0.05 }),
  hit: () => noise(0.08, 0.12),
  magic: () => {
    tone({ freq: 1400, to: 2400, dur: 0.08, type: 'sine', vol: 0.06 });
    tone({ freq: 1800, to: 3000, dur: 0.08, type: 'sine', vol: 0.04, delay: 0.06 });
  },
  fireball: () => {
    noise(0.18, 0.1);
    tone({ freq: 220, to: 80, dur: 0.2, type: 'sawtooth', vol: 0.05 });
  },
  learn: () => seq([392, 494, 587, 784, 988, 1175, 1568], 0.07, { type: 'triangle', vol: 0.07 }),
  roar: () => tone({ freq: 110, to: 55, dur: 0.5, type: 'sawtooth', vol: 0.1 }),
  bossDown: () => seq([196, 247, 294, 392, 494, 587, 784], 0.09, { vol: 0.06 }),
  mapStep: () => tone({ freq: 660, dur: 0.05, vol: 0.04 }),
  enter: () => seq([392, 523, 659, 784], 0.06, { vol: 0.05 }),
  stomp: () => tone({ freq: 520, to: 140, dur: 0.12, vol: 0.07 }),
  cheese: () => seq([988, 1319], 0.06, { vol: 0.05 }),
  bump: () => tone({ freq: 160, to: 80, dur: 0.08, type: 'triangle', vol: 0.18 }),
  brick: () => noise(0.2, 0.15),
  hurt: () => tone({ freq: 420, to: 90, dur: 0.3, type: 'sawtooth', vol: 0.06 }),
  heart: () => seq([523, 659, 784, 1047], 0.05, { vol: 0.05 }),
  oneUp: () => seq([659, 784, 1319, 1047, 1175, 1568], 0.07, { vol: 0.05 }),
  pause: () => seq([784, 523], 0.06, { vol: 0.05 }),
  die: () => seq([494, 466, 440, 415, 392, 330, 262], 0.11, { type: 'triangle', vol: 0.12 }),
  clear: () => seq([523, 659, 784, 1047, 784, 1047, 1319], 0.1, { vol: 0.05 }),
};
