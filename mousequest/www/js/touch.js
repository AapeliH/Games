// On-screen controls for phones / Android. Shown automatically on touch devices.

export function setupTouch(input) {
  const root = document.getElementById('touch');
  if (!root) return;

  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) root.classList.add('on');
  window.addEventListener('touchstart', () => root.classList.add('on'), { once: true, passive: true });

  // Action buttons (jump / stab / pause)
  root.querySelectorAll('[data-action]').forEach((btn) => {
    const a = btn.dataset.action;
    const down = (e) => {
      e.preventDefault();
      if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
      input.setTouch(a, true);
      btn.classList.add('pressed');
    };
    const up = (e) => {
      e.preventDefault();
      input.setTouch(a, false);
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // D-pad: the finger position relative to the pad centre picks the direction(s),
  // so you can slide between left and right without lifting.
  const pad = document.getElementById('dpad');
  const active = new Map();
  const apply = () => {
    const dirs = { left: false, right: false, up: false, down: false };
    for (const list of active.values()) for (const d of list) dirs[d] = true;
    for (const d of Object.keys(dirs)) {
      if (input.touch[d] !== dirs[d]) input.setTouch(d, dirs[d]);
    }
    pad.dataset.dirs = Object.keys(dirs).filter((d) => dirs[d]).join(' ');
  };
  const dirsAt = (e) => {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dead = r.width * 0.14;
    const out = [];
    if (dx < -dead) out.push('left');
    if (dx > dead) out.push('right');
    if (dy < -dead * 1.8) out.push('up');
    if (dy > dead * 1.8) out.push('down');
    return out;
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    active.set(e.pointerId, dirsAt(e));
    apply();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!active.has(e.pointerId)) return;
    active.set(e.pointerId, dirsAt(e));
    apply();
  });
  const end = (e) => {
    active.delete(e.pointerId);
    apply();
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  pad.addEventListener('lostpointercapture', end);
}
