// Parallax backgrounds, pre-rendered pixel-crisp, in the dark ruins style:
//   overworld -> night sky, moon, distant castle towers with lit windows,
//                ruined stone arches with banners and lanterns, a mill with a
//                water wheel, and dark water along the bottom
//   cave      -> inside the old mill: stone brick walls with wooden beams,
//                glowing teal windows, purple banners, lanterns and chains,
//                wooden scaffolding and a water channel in front
// Each layer repeats every PERIOD px and scrolls at its own speed (factor).

import { VIEW_H } from './config.js';
import { canvas } from './gfx.js';

const PERIOD = 512;

const C = {
  outline: '#0a0a14',
  wood: '#4a3020', woodDark: '#2a1a10', woodLight: '#6a4630',
  banner: '#4a2a80', bannerLight: '#7048b8', bannerDark: '#2e1856', sigil: '#c8b0f0',
  glass: '#58e0d0', glassLight: '#b8fff0', glassDark: '#1e8a8a',
  lamp: '#f8c048', lampLight: '#fff0a0',
  water: '#123c4c', waterLight: '#2a7a88', foam: '#9ef0e8',
};

function layer(draw, h = VIEW_H) {
  const c = canvas(PERIOD, h);
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, hh = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), w, hh);
  };
  draw(px, ctx);
  return c;
}

// Soft round glow (lanterns, windows), drawn as stacked translucent discs
function glow(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 4; i >= 1; i--) {
    ctx.globalAlpha = 0.07;
    const rr = (r * i) / 4;
    for (let y = -rr; y <= rr; y++) {
      const w = Math.round(Math.sqrt(rr * rr - y * y));
      ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
    }
  }
  ctx.restore();
}

function lantern(px, ctx, x, y, hang = 0) {
  if (hang) px(x + 2, y - hang, '#3a3a4a', 1, hang);
  glow(ctx, x + 2.5, y + 5, 18, C.lamp);
  px(x, y, C.outline, 6, 9);
  px(x + 1, y, '#3a3a4a', 4, 2);
  px(x + 1, y + 2, C.lamp, 4, 5);
  px(x + 2, y + 3, C.lampLight, 2, 3);
  px(x + 1, y + 7, '#3a3a4a', 4, 1);
}

function banner(px, x, y, h = 26) {
  px(x - 2, y - 1, C.woodDark, 14, 2); // rod
  px(x, y + 1, C.outline, 10, h);
  px(x + 1, y + 1, C.banner, 8, h - 2);
  px(x + 1, y + 1, C.bannerLight, 1, h - 3);
  px(x + 8, y + 1, C.bannerDark, 1, h - 2);
  for (let i = 0; i < 4; i++) { // swallowtail end
    px(x + 1 + i, y + h - 1 + i - 3, C.banner, 1, 1);
    px(x + 8 - i, y + h - 1 + i - 3, C.banner, 1, 1);
  }
  px(x + 4, y + h - 1, C.outline, 2, 3);
  // a simple sigil: ring with a cross bar
  px(x + 3, y + 7, C.sigil, 4, 1); px(x + 3, y + 11, C.sigil, 4, 1);
  px(x + 2, y + 8, C.sigil, 1, 3); px(x + 7, y + 8, C.sigil, 1, 3);
  px(x + 4, y + 5, C.sigil, 2, 12);
}

function archWindow(px, ctx, x, y, w = 12, h = 18) {
  glow(ctx, x + w / 2, y + h / 2, 22, C.glass);
  const inside = (xx, yy) => yy >= w / 2 ? true : (xx - (w - 1) / 2) ** 2 + (yy - w / 2) ** 2 <= (w / 2) ** 2;
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      if (!inside(xx, yy)) continue;
      const edge = !inside(xx - 1, yy) || !inside(xx + 1, yy) || !inside(xx, yy - 1) || yy === h - 1 || xx === 0 || xx === w - 1;
      let col = edge ? C.outline : (xx + yy) % 5 === 0 ? C.glassLight : C.glass;
      if (!edge && (xx === Math.floor(w / 2) || yy === Math.floor(h / 2) + 2)) col = C.outline; // mullions
      if (!edge && yy > h - 5 && col !== C.outline) col = C.glassDark;
      px(x + xx, y + yy, col);
    }
  }
  px(x - 1, y + h, '#2a2a44', w + 2, 2); // sill
}

// Wall of stone bricks
function brickWall(px, y0, y1, base, mortar, light, seed = 1) {
  px(0, y0, mortar, PERIOD, y1 - y0);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = y0, row = 0; y < y1; y += 8, row++) {
    for (let x = row % 2 ? -8 : 0; x < PERIOD; x += 16) {
      const shade = r() < 0.2 ? light : base;
      px(x + 1, y + 1, shade, 15, 6);
      if (r() < 0.3) px(x + 2 + Math.floor(r() * 10), y + 2, light, 3, 1);
    }
  }
}

function waterStrip(px, y, h) {
  px(0, y, C.water, PERIOD, h);
  px(0, y, C.waterLight, PERIOD, 1);
  for (let x = 0; x < PERIOD; x += 23) px(x + ((x * 7) % 11), y + 3 + ((x / 23) % 3) * 3, C.waterLight, 6, 1);
  for (let x = 5; x < PERIOD; x += 41) px(x, y + 1, C.foam, 3, 1);
}

function waterWheel(px, cx, cy, r) {
  for (let a = 0; a < 360; a += 1) { // rim
    const t = (a * Math.PI) / 180;
    for (const rr of [r, r - 1, r - 2, r - 6]) px(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr, rr === r - 6 ? C.woodDark : C.wood);
  }
  for (let k = 0; k < 8; k++) { // spokes and paddles
    const t = (k * Math.PI) / 4 + 0.2;
    for (let i = 0; i < r; i++) px(cx + Math.cos(t) * i, cy + Math.sin(t) * i, i % 6 === 0 ? C.woodLight : C.wood, 2, 2);
    px(cx + Math.cos(t) * r - 3, cy + Math.sin(t) * r - 3, C.woodDark, 6, 6);
  }
  px(cx - 3, cy - 3, C.outline, 7, 7);
  px(cx - 2, cy - 2, '#5a5a6e', 5, 5);
}

// Wooden post-and-beam frame (scaffolding, mill timbers)
function timberFrame(px, x, y, w, h, col = C.wood, dark = C.woodDark) {
  px(x, y, dark, 6, h);          // left post
  px(x + 1, y, col, 4, h);
  px(x + w - 6, y, dark, 6, h);  // right post
  px(x + w - 5, y, col, 4, h);
  px(x, y, dark, w, 6);          // top beam
  px(x, y + 1, col, w, 4);
  for (let i = 0; i < Math.min(w, h) - 6; i++) { // diagonal braces
    px(x + 6 + i, y + 6 + i, col, 3, 2);
    px(x + w - 9 - i, y + 6 + i, col, 3, 2);
  }
}

export function buildBackground(theme) {
  if (theme === 'cave') return buildMill();
  if (theme === 'tree') return buildTree();
  return buildRuins();
}

// Outdoors at night
function buildRuins() {
  const sky = layer((px) => {
    for (let y = 0; y < VIEW_H; y++) {
      const t = y / VIEW_H;
      const r = Math.round(14 + 22 * t), g = Math.round(12 + 30 * t * t), b = Math.round(34 + 46 * t);
      px(0, y, `rgb(${r},${g},${b})`, PERIOD, 1);
    }
    // stars
    let s = 3;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) px(Math.floor(rnd() * PERIOD), Math.floor(rnd() * 90), rnd() < 0.3 ? '#c8f0ff' : '#6a78a8');
  });

  // far: moon and castle towers with a few lit windows
  const far = layer((px, ctx) => {
    glow(ctx, 380, 40, 40, '#a8f0f0');
    for (let y = -12; y <= 12; y++) {
      const w = Math.round(Math.sqrt(144 - y * y));
      px(380 - w, 40 + y, '#c8f4ee', w * 2, 1);
    }
    px(374, 34, '#a0d8d4', 4, 3); px(384, 44, '#a0d8d4', 3, 2);
    const silhouette = '#1a1834';
    const towers = [[30, 70, 26], [70, 96, 18], [150, 60, 30], [230, 88, 20], [300, 74, 24], [440, 66, 28]];
    for (let x = 0; x < PERIOD; x++) px(x, 120 + 6 * Math.sin(x / 40), silhouette, 1, VIEW_H);
    for (const [x, top, w] of towers) {
      px(x, top, silhouette, w, VIEW_H);
      for (let i = 0; i < w / 2 + 2; i++) px(x - 2 + i, top - 1 - i, silhouette, w + 4 - i * 2, 1); // pointed roof
      px(x + w / 2 - 2, top + 10, '#3ab8b0', 3, 4);
      if (w > 22) px(x + 4, top + 26, '#f0b040', 2, 3);
    }
  });

  // middle: ruined stone arches with banners and lanterns
  const mid = layer((px, ctx) => {
    const stone = '#24223c', light = '#302e4e', mortar = '#161428';
    brickWall(px, 92, VIEW_H, stone, mortar, light, 7);
    // cut arches out of the wall so the far layer shows through
    ctx.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 2; k++) {
      for (const ax of [k * 256 + 60, k * 256 + 150]) {
        ctx.beginPath();
        ctx.moveTo(ax, VIEW_H);
        ctx.lineTo(ax, 134);
        ctx.arc(ax + 22, 134, 22, Math.PI, 0);
        ctx.lineTo(ax + 44, VIEW_H);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    // broken top edge
    for (let x = 0; x < PERIOD; x += 16) {
      const missing = (x * 13) % 7;
      if (missing < 2) ctx.clearRect(x, 92, 16, 8 + missing * 8);
    }
    for (let k = 0; k < 2; k++) {
      banner(px, k * 256 + 22, 104, 30);
      banner(px, k * 256 + 216, 104, 30);
      lantern(px, ctx, k * 256 + 120, 112, 8);
    }
  });

  // near: a timber mill with a water wheel, and water along the bottom
  const near = layer((px, ctx) => {
    timberFrame(px, 300, 96, 70, 80);
    px(300, 96, C.outline, 70, 1);
    waterWheel(px, 420, 150, 34);
    lantern(px, ctx, 330, 108, 6);
    timberFrame(px, 40, 120, 50, 56);
    waterStrip(px, 176, 16);
    // a thin waterfall from the mill
    for (let y = 104; y < 176; y++) {
      px(372, y, '#3aa8b0', 6, 1);
      if ((y * 3) % 7 === 0) px(373, y, C.foam, 2, 1);
    }
    for (let i = 0; i < 6; i++) px(368 + i * 3, 175 - (i % 2), C.foam, 2, 1);
  });

  return { sky: '#0e0c22', skyCanvas: sky, layers: [{ factor: 0.08, canvas: far }, { factor: 0.3, canvas: mid }, { factor: 0.55, canvas: near }] };
}

// Inside the old mill / dungeon
function buildMill() {
  const wall = layer((px, ctx) => {
    brickWall(px, 0, VIEW_H, '#1e1c34', '#121024', '#28263f', 11);
    for (let k = 0; k < 2; k++) {
      const x0 = k * 256;
      // timber frame bays
      timberFrame(px, x0 + 8, 24, 120, VIEW_H - 24);
      timberFrame(px, x0 + 128, 24, 120, VIEW_H - 24);
      archWindow(px, ctx, x0 + 54, 58, 14, 22);
      archWindow(px, ctx, x0 + 182, 58, 14, 22);
      banner(px, x0 + 98, 44, 34);
      lantern(px, ctx, x0 + 150, 52, 14);
      // hanging chain
      for (let y = 30; y < 74; y += 3) px(x0 + 228, y, '#4a4a5e', 2, 2);
      px(x0 + 226, 74, '#4a4a5e', 6, 2);
    }
    // ceiling beam
    px(0, 18, C.woodDark, PERIOD, 8);
    px(0, 19, C.wood, PERIOD, 5);
    px(0, 19, C.woodLight, PERIOD, 1);
  });

  const front = layer((px, ctx) => {
    // scaffolding silhouettes and a water channel
    timberFrame(px, 60, 132, 90, 44, '#2e2034', '#1a1220');
    px(60, 132, '#3a2a40', 90, 2);
    timberFrame(px, 330, 120, 70, 56, '#2e2034', '#1a1220');
    waterWheel(px, 260, 160, 26);
    waterStrip(px, 176, 16);
    lantern(px, ctx, 100, 120, 0);
  });

  return { sky: '#100c1c', layers: [{ factor: 0.3, canvas: wall }, { factor: 0.6, canvas: front }] };
}

// The big tree at night (tall level): far forest trunks and the great trunk
// itself, both repeating upwards so climbing feels like climbing.
const TALL = 256; // height of the vertically repeating layers

function buildTree() {
  const far = layer((px, ctx) => {
    let s = 5;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // distant trunks, full height so they repeat seamlessly
    for (const [x, w] of [[20, 14], [96, 10], [170, 18], [260, 12], [330, 16], [420, 11], [480, 14]]) {
      px(x, 0, '#101c1c', w, TALL);
      px(x + 2, 0, '#14231f', 2, TALL);
      for (let y = 20 + (x % 50); y < TALL; y += 90) { // side branches with leaf clumps
        const dir = (x + y) % 2 ? 1 : -1;
        for (let i = 0; i < 26; i++) px(x + w / 2 + dir * i, y - i / 3, '#101c1c', 2, 3);
        glowLeaves(px, x + w / 2 + dir * 30, y - 10, rnd);
      }
    }
    for (let i = 0; i < 40; i++) px(Math.floor(rnd() * PERIOD), Math.floor(rnd() * TALL), rnd() < 0.5 ? '#d8ff90' : '#58e0d0'); // fireflies
  }, TALL);

  const trunk = layer((px, ctx) => {
    // the great trunk: wide bark columns with grain, knot holes and moss
    const x0 = 96, x1 = 416;
    px(x0 - 4, 0, '#0c0a08', x1 - x0 + 8, TALL);
    for (let x = x0; x < x1; x += 4) {
      const shade = (x * 7) % 3 === 0 ? '#2a1e16' : (x * 5) % 4 === 0 ? '#1c140e' : '#241a12';
      px(x, 0, shade, 4, TALL);
      px(x + 3, 0, '#140e0a', 1, TALL);
    }
    for (const [hx, hy] of [[150, 40], [330, 120], [220, 200]]) { // hollows with a glow inside
      glow(ctx, hx + 7, hy + 9, 20, '#58e0d0');
      px(hx, hy, '#0c0a08', 14, 18);
      px(hx + 2, hy + 2, '#081414', 10, 14);
      px(hx + 4, hy + 8, '#58e0d0', 2, 2);
      px(hx + 8, hy + 10, '#58e0d0', 2, 2);
    }
    for (let y = 0; y < TALL; y += 32) { // moss and hanging vines on the bark
      const vx = x0 + ((y * 37) % (x1 - x0));
      for (let i = 0; i < 22; i++) px(vx + Math.round(Math.sin(i / 3) * 2), y + i, i % 5 === 0 ? '#4e9a48' : '#2e6a3a', 2, 1);
    }
    for (const [mx, my] of [[120, 90], [380, 30], [300, 230]]) { // glowing mushrooms on the bark
      glow(ctx, mx + 3, my, 12, '#b080f0');
      px(mx, my, '#7848c0', 7, 3);
      px(mx + 1, my - 1, '#b080f0', 5, 1);
      px(mx + 3, my + 3, '#e8dcc0', 1, 3);
    }
  }, TALL);

  return {
    sky: '#0a1214',
    layers: [
      { factor: 0.1, factorY: 0.08, canvas: far },
      { factor: 0.25, factorY: 0.3, canvas: trunk },
    ],
  };
}

function glowLeaves(px, cx, cy, rnd) {
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 9;
    px(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, rnd() < 0.3 ? '#1e3a2a' : '#142a20', 3, 2);
  }
}

const mod = (a, n) => ((a % n) + n) % n;

export function drawBackground(ctx, bg, cam, viewW, viewH) {
  ctx.fillStyle = bg.sky;
  ctx.fillRect(0, 0, viewW, viewH);
  if (bg.skyCanvas) {
    ctx.drawImage(bg.skyCanvas, 0, 0);
    if (viewW > PERIOD) ctx.drawImage(bg.skyCanvas, PERIOD, 0);
  }
  for (const l of bg.layers) {
    const off = Math.round(mod(cam.x * l.factor, PERIOD));
    if (l.factorY !== undefined) {
      // repeats upwards too (tall levels)
      const h = l.canvas.height;
      const offY = Math.round(mod(cam.y * l.factorY, h));
      for (let y = -offY; y < viewH; y += h) {
        ctx.drawImage(l.canvas, -off, y);
        ctx.drawImage(l.canvas, PERIOD - off, y);
      }
      continue;
    }
    ctx.drawImage(l.canvas, -off, 0);
    ctx.drawImage(l.canvas, PERIOD - off, 0);
  }
}
