// Parallax backgrounds (sky, clouds, hills / cave rocks), pre-rendered pixel-crisp.

import { VIEW_H } from './config.js';
import { canvas } from './gfx.js';

const PERIOD = 512; // every layer repeats every 512 px

function layer(draw) {
  const c = canvas(PERIOD, VIEW_H);
  const ctx = c.getContext('2d');
  draw((x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  });
  return c;
}

// Fill columns below a height function, with an outline on top
function hills(px, heightFn, fill, outline, dots) {
  for (let x = 0; x < PERIOD; x++) {
    const h = Math.round(heightFn(x));
    px(x, h, fill, 1, VIEW_H - h);
    px(x, h, outline, 1, 2);
    if (dots) {
      for (let y = h + 8; y < VIEW_H; y++) {
        const row = Math.floor(y / 10);
        if (y % 10 === 0 && (x + row * 6) % 12 === 0) px(x, y, dots, 2, 2);
      }
    }
  }
}

function blob(w, h, circles, fill, outline) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const inside = (x, y) => circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      ctx.fillStyle = edge ? outline : fill;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const wave = (x, k, phase = 0) => Math.sin((2 * Math.PI * x * k) / PERIOD + phase);

export function buildBackground(theme) {
  if (theme === 'cave') {
    return {
      sky: '#140c24',
      layers: [
        {
          factor: 0.25,
          canvas: layer((px) => {
            for (let x = 0; x < PERIOD; x++) {
              const top = 18 + 22 * Math.abs(wave(x, 7, 1)) + 8 * wave(x, 19);
              px(x, 0, '#24183c', 1, Math.round(top));
              const bot = 120 + 18 * Math.abs(wave(x, 5, 2)) + 6 * wave(x, 13);
              px(x, Math.round(bot), '#24183c', 1, VIEW_H);
            }
          }),
        },
        {
          factor: 0.5,
          canvas: layer((px) => {
            hills(px, (x) => 140 + 16 * Math.abs(wave(x, 3, 0.4)) - 10 * Math.abs(wave(x, 8)), '#34245a', '#4c3a80');
          }),
        },
      ],
      clouds: null,
    };
  }

  // overworld
  return {
    sky: '#94d8f8',
    layers: [
      {
        factor: 0.2,
        canvas: layer((px) => {
          hills(px, (x) => 112 - 30 * Math.abs(wave(x, 2, 0.3)) - 10 * Math.abs(wave(x, 5)), '#a8e0b8', '#68b088');
        }),
      },
      {
        factor: 0.45,
        canvas: layer((px) => {
          hills(px, (x) => 150 - 34 * Math.max(0, wave(x, 3, 1)) - 8 * Math.abs(wave(x, 7)), '#50b860', '#185028', '#2c8a40');
        }),
      },
    ],
    clouds: {
      factor: 0.1,
      sprite: blob(34, 18, [[8, 11, 6], [17, 8, 8], [26, 11, 6], [17, 12, 6]], '#ffffff', '#70a8d8'),
      positions: [[30, 22], [170, 12], [300, 34], [430, 18]],
    },
  };
}

const mod = (a, n) => ((a % n) + n) % n;

export function drawBackground(ctx, bg, cam, viewW, viewH) {
  ctx.fillStyle = bg.sky;
  ctx.fillRect(0, 0, viewW, viewH);
  if (bg.clouds) {
    const off = mod(cam.x * bg.clouds.factor, PERIOD);
    for (const [x, y] of bg.clouds.positions) {
      for (const k of [0, PERIOD]) {
        const sx = Math.round(x - off + k);
        if (sx > -40 && sx < viewW) ctx.drawImage(bg.clouds.sprite, sx, y);
      }
    }
  }
  for (const l of bg.layers) {
    const off = Math.round(mod(cam.x * l.factor, PERIOD));
    ctx.drawImage(l.canvas, -off, 0);
    ctx.drawImage(l.canvas, PERIOD - off, 0);
  }
}
