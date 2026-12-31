// Entry point: sets up the canvas, input and the fixed-timestep game loop.

import { VIEW_H, MIN_VIEW_W, MAX_VIEW_W, STEP_MS } from './config.js';
import { Input } from './input.js';
import { setupTouch } from './touch.js';
import { unlockAudio } from './audio.js';
import { Game } from './game.js';

const canvas = document.getElementById('game');
const input = new Input();
input.onAnyInput = unlockAudio;
setupTouch(input);
// Hide the on-screen buttons while a gamepad is in use; touching the screen brings them back
input.onDevice = (device) => {
  const touch = document.getElementById('touch');
  if (touch && device === 'pad') touch.classList.remove('on');
};

const game = new Game(canvas, input);
window.game = game; // handy for debugging in the browser console

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  const w = Math.round(Math.min(MAX_VIEW_W, Math.max(MIN_VIEW_W, VIEW_H * aspect)));
  canvas.width = w;
  canvas.height = VIEW_H;
  const scale = Math.min(window.innerWidth / w, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  game.viewW = w;
  game.ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

// Taps / clicks on the canvas (belt slots, backpack cells), in game pixels
canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect();
  game.handleTap(((e.clientX - r.left) * canvas.width) / r.width, ((e.clientY - r.top) * canvas.height) / r.height);
  unlockAudio();
});

let last = performance.now();
let acc = 0;
function loop(now) {
  acc += Math.min(now - last, 250);
  last = now;
  input.pollGamepad();
  while (acc >= STEP_MS) {
    game.update();
    input.endStep();
    acc -= STEP_MS;
  }
  game.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Offline support when hosted on the web (skipped on localhost / inside the Android app)
const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !isLocal) {
  navigator.serviceWorker.register('sw.js');
}
