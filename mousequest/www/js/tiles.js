// Procedurally drawn 16x16 tiles in a dark, moody ruins style: mossy cut stone
// on rough purple-brown rock, wooden crates and planks, iron spikes and an
// arched wooden door. One palette per level theme ('overworld' = outdoor ruins
// at night, 'cave' = inside the old mill / dungeon).
// Also draws small decorations (ferns, crystals, mushrooms) that sit on top of
// ground tiles; they don't collide with anything.

import { TILE } from './config.js';
import { canvas } from './gfx.js';

export const THEMES = {
  overworld: {
    outline: '#0a0a14',
    rock: '#2e2438', rockDark: '#1e1828', rockLight: '#3e3250', rockHi: '#4e4064',
    stone: '#3a3c5c', stoneDark: '#262840', stoneLight: '#545878', stoneHi: '#6e7896',
    moss: '#3e7040', mossLight: '#68a050', mossDark: '#24482c',
    wood: '#5a3a28', woodDark: '#34200f', woodLight: '#7e5636', iron: '#545a6e', ironLight: '#9098b0',
  },
  // inside the big tree: bark instead of stone, leaves instead of moss
  tree: {
    outline: '#0a0806', bark: true,
    rock: '#3a2a1e', rockDark: '#24180f', rockLight: '#4e3826', rockHi: '#64482e',
    stone: '#3a2a1e', stoneDark: '#24180f', stoneLight: '#4e3826', stoneHi: '#64482e',
    moss: '#2e6a3a', mossLight: '#4e9a48', mossDark: '#1a4026',
    wood: '#5a3a22', woodDark: '#2e1c0e', woodLight: '#7e5632', iron: '#5a4a3a', ironLight: '#a08868',
  },
  cave: {
    outline: '#08060f',
    rock: '#2a2034', rockDark: '#1a1424', rockLight: '#382c48', rockHi: '#463a5a',
    stone: '#34304e', stoneDark: '#221f36', stoneLight: '#4a4668', stoneHi: '#625e86',
    moss: '#2e6048', mossLight: '#4e9060', mossDark: '#1a3c30',
    wood: '#523424', woodDark: '#2e1c10', woodLight: '#744e32', iron: '#4e5266', ironLight: '#8a90aa',
  },
};

function rng(seed) {
  return () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}

function tile(draw, w = TILE, h = TILE) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const px = (x, y, col, pw = 1, ph = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, pw, ph);
  };
  draw(px, ctx);
  return c;
}

// Rough rock: rounded cobbles with dark gaps (the inside of platforms)
function drawRock(px, T, seed) {
  px(0, 0, T.rockDark, 16, 16);
  const r = rng(seed);
  // a staggered grid of cobbles, each a slightly different size
  const rows = [[0, 5], [5, 5], [10, 6]];
  rows.forEach(([y0, h], row) => {
    let x = row % 2 ? -3 : 0;
    while (x < 16) {
      const w = 5 + Math.floor(r() * 3);
      const x0 = Math.max(0, x + 1);
      const x1 = Math.min(16, x + w);
      if (x1 > x0) {
        px(x0, y0 + 1, T.rock, x1 - x0, h - 1);
        px(x0, y0 + 1, T.rockLight, x1 - x0, 1);         // lit top edge
        px(x0, y0 + 1, T.rockLight, 1, h - 2);
        if (r() < 0.5) px(x0 + 1, y0 + 2, T.rockHi, 1, 1); // glint
      }
      x += w;
    }
  });
}

// A row of cut stone blocks (the cap of a platform, columns, stairs)
function drawStoneRow(px, T, y0, h, offset, seed) {
  const r = rng(seed);
  px(0, y0, T.outline, 16, h);
  for (let x = offset - 8; x < 16; x += 8) {
    const x0 = Math.max(0, x + 1);
    const x1 = Math.min(16, x + 8);
    if (x1 <= x0) continue;
    px(x0, y0 + 1, T.stone, x1 - x0, h - 2);
    px(x0, y0 + 1, T.stoneLight, x1 - x0, 1);
    px(x0, y0 + h - 2, T.stoneDark, x1 - x0, 1);
    if (r() < 0.6) px(x0 + 1 + Math.floor(r() * 4), y0 + 2 + Math.floor(r() * (h - 4)), T.stoneDark, 2, 1); // chip
    if (r() < 0.4) px(x0 + 1, y0 + 1, T.stoneHi, 2, 1);
  }
}

// Bark: vertical wood grain with knots (the inside of the big tree)
function drawBark(px, T, seed) {
  px(0, 0, T.rock, 16, 16);
  const r = rng(seed);
  for (let x = 0; x < 16; x += 3) {
    const wob = Math.floor(r() * 3);
    px(x, 0, T.rockDark, 1, 16);
    px(x + 1, wob, T.rockLight, 1, 5 + wob);
    if (r() < 0.4) px(x + 1, 9 + wob, T.rockHi, 1, 3);
  }
  if (r() < 0.6) {
    const kx = 3 + Math.floor(r() * 8), ky = 3 + Math.floor(r() * 8);
    px(kx, ky, T.rockDark, 4, 3); // knot
    px(kx + 1, ky + 1, T.outline, 2, 1);
  }
}

export function buildTileset(themeName) {
  const T = THEMES[themeName] || THEMES.overworld;
  const fill = T.bark ? drawBark : drawRock;

  const ground = tile((px) => fill(px, T, 7));

  // Top of a platform: cut stone cap with moss growing over it, rock below
  const groundTop = tile((px) => {
    fill(px, T, 11);
    if (!T.bark) drawStoneRow(px, T, 2, 7, 4, 3);
    // moss blanket on top, with strands drooping over the stone
    px(0, 0, T.outline, 16, 1);
    px(0, 1, T.mossLight, 16, 1);
    px(0, 2, T.moss, 16, 1);
    const drips = [1, 2, 2, 0, 3, 1, 0, 2, 1, 3, 0, 1, 2, 0, 1, 2];
    drips.forEach((d, x) => {
      if (d > 0) px(x, 3, T.moss, 1, d);
      if (d > 1) px(x, 3 + d, T.mossDark, 1, 1);
    });
    px(3, 1, '#8ac060', 2, 1);
    px(11, 1, '#8ac060', 1, 1);
  });

  // Underside of a ceiling / overhang: rock with hanging moss and roots
  const groundUnder = tile((px) => {
    fill(px, T, 19);
    px(0, 15, T.outline, 16, 1);
    for (const [x, len] of [[2, 3], [6, 1], [9, 4], [13, 2]]) {
      px(x, 13, T.mossDark, 1, 2);
      px(x, 15, T.moss, 1, len > 2 ? 1 : 0);
    }
  });

  // Breakable block ('B'): a wooden crate
  const brick = tile((px) => {
    px(0, 0, T.outline, 16, 16);
    px(1, 1, T.wood, 14, 14);
    for (let y = 1; y < 15; y += 4) px(1, y, T.woodLight, 14, 1); // planks
    for (let y = 4; y < 15; y += 4) px(1, y, T.woodDark, 14, 1);
    px(1, 1, T.woodDark, 2, 14); // frame
    px(13, 1, T.woodDark, 2, 14);
    px(1, 1, T.woodDark, 14, 2);
    px(1, 13, T.woodDark, 14, 2);
    for (let i = 0; i < 10; i++) {   // diagonal brace
      px(3 + i, 3 + i, T.woodLight, 1, 1);
      px(4 + i, 3 + i, T.woodDark, 1, 1);
    }
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) px(x, y, T.ironLight); // nails
  });

  // Solid stone block ('S'): two courses of big cut stones
  const stone = tile((px) => {
    drawStoneRow(px, T, 0, 8, 0, 5);
    drawStoneRow(px, T, 8, 8, 4, 9);
  });

  // One-way platform ('='): planks on brackets, or a leafy branch in the tree
  const plat = T.bark ? tile((px) => {
    px(0, 1, T.outline, 16, 6);
    px(0, 2, T.wood, 16, 4);
    px(0, 2, T.woodLight, 16, 1);
    px(0, 5, T.woodDark, 16, 1);
    for (const x of [2, 9, 13]) px(x, 3, T.woodDark, 2, 1); // bark lines
    // leaves along the top
    for (const [x, c] of [[0, T.mossLight], [3, T.moss], [6, T.mossLight], [10, T.moss], [13, T.mossLight]]) {
      px(x, 0, T.outline, 4, 2);
      px(x + 1, 0, c, 2, 1);
    }
    px(5, 7, T.mossDark, 2, 2); // a hanging leaf
    px(12, 7, T.mossDark, 1, 3);
  }) : tile((px) => {
    px(0, 0, T.outline, 16, 7);
    px(0, 1, T.woodLight, 16, 1);
    px(0, 2, T.wood, 16, 3);
    px(0, 5, T.woodDark, 16, 1);
    px(5, 1, T.outline, 1, 5);
    px(12, 1, T.outline, 1, 5);
    px(2, 3, T.ironLight, 1, 1);
    px(9, 3, T.ironLight, 1, 1);
    // little brackets underneath
    px(2, 7, T.outline, 3, 3);
    px(3, 7, T.iron, 1, 2);
    px(11, 7, T.outline, 3, 3);
    px(12, 7, T.iron, 1, 2);
  });

  // Ladder ('H'): two rails and rungs (rope and sticks in the tree)
  const ladder = tile((px) => {
    const rail = T.bark ? '#8a7048' : T.woodLight;
    px(2, 0, T.outline, 3, 16);
    px(11, 0, T.outline, 3, 16);
    px(3, 0, rail, 1, 16);
    px(12, 0, rail, 1, 16);
    for (const y of [2, 7, 12]) {
      px(2, y, T.outline, 12, 3);
      px(3, y + 1, T.wood, 10, 1);
    }
  });

  // Iron spikes with a rusty base (thorns in the tree)
  const spike = T.bark ? tile((px) => {
    px(0, 13, T.outline, 16, 3);
    px(0, 14, T.mossDark, 16, 1);
    for (const [cx, tall, lean] of [[3, 8, -1], [8, 10, 0], [13, 7, 1]]) {
      for (let i = 0; i < tall; i++) {
        const x = cx + Math.round((lean * i) / 3);
        const w = Math.max(1, Math.round((tall - i) / 3));
        px(x - w, 13 - i, T.outline, w * 2 + 1, 1);
        if (w > 1) px(x - w + 1, 13 - i, i < 2 ? T.mossDark : '#6a4a2a', w * 2 - 1, 1);
      }
      px(cx + lean * 2, 13 - tall, '#d8c8a0', 1, 1);
    }
  }) : tile((px) => {
    px(0, 13, T.outline, 16, 3);
    px(0, 14, T.woodDark, 16, 1);
    for (const cx of [3, 8, 13]) {
      for (let y = 4; y < 14; y++) {
        const hw = Math.round(((y - 4) / 9) * 2.5);
        for (let x = cx - hw - 1; x <= cx + hw; x++) {
          const edge = x === cx - hw - 1 || x === cx + hw;
          px(x, y, edge ? T.outline : x < cx ? T.ironLight : T.iron);
        }
      }
      px(cx - 1, 4, '#c8d0e8', 1, 1);
    }
  });

  // Exit door (16x32): wooden door in a stone arch, with a lantern glow
  const door = tile((px) => {
    const arch = (x, y, r) => x >= 8 - r && x < 8 + r && y >= 32 - 30 && (y >= 10 || (x - 7.5) ** 2 + (y - 10) ** 2 <= r * r);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 16; x++) {
        if (!arch(x, y, 8)) continue;
        if (!arch(x, y, 6)) {
          // stone frame
          const edge = !arch(x - 1, y, 8) || !arch(x + 1, y, 8) || !arch(x, y - 1, 8);
          px(x, y, edge ? T.outline : (Math.floor(y / 4) + (x < 8 ? 0 : 1)) % 2 ? T.stoneLight : T.stone);
        } else if (!arch(x, y, 5)) {
          px(x, y, T.outline);
        } else {
          // planks with iron bands
          px(x, y, x === 6 || x === 9 ? T.woodDark : x < 6 ? T.woodLight : T.wood);
          if (y === 14 || y === 24) px(x, y, T.iron);
        }
      }
    }
    px(10, 19, '#f8d838', 2, 2);       // handle
    px(6, 9, '#f8d838', 3, 2);         // little cheese sign
    px(7, 8, '#f8d838', 2, 1);
    px(0, 31, T.outline, 16, 1);
  }, 16, 32);

  return { ground, groundTop, groundUnder, brick, stone, plat, ladder, spike, door, edge: T.outline, decor: buildDecor(T) };
}

// ------------------------------------------------------------------ decorations

function sprite(rows, pal) {
  return tile((px) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (pal[row[x]]) px(x, y, pal[row[x]]);
    });
  }, rows[0].length, rows.length);
}

// Small plants and crystals that stand on top of ground tiles (bottom-aligned)
function buildDecor(T) {
  const pal = {
    k: T.outline, g: T.moss, G: T.mossLight, d: T.mossDark,
    p: '#7848c0', P: '#b080f0', w: '#e8d8ff', m: '#5a3a8a', s: '#c8b0a0', r: T.rockLight, R: T.rockHi,
  };
  const fern = sprite([
    '...G....G...',
    '..Gg...Gg...',
    '.Gg.G.Gg.G..',
    'Gg..GgG...G.',
    'g...gGg...g.',
    '..Gg.g.gG...',
    '.Gg..g..gG..',
    '.g...g...g..',
    '.....d......',
  ], pal);
  const crystal = sprite([
    '...k......',
    '..kPk..k..',
    '..kPpk.kk.',
    '.kwPpk.kPk',
    '.kPPpkkPpk',
    'kk.PpkkPpk',
    'kPkPpkkpmk',
    'kPpkpmkpmk',
    'kkkkkkkkkk',
  ], pal);
  const mushrooms = sprite([
    '.kkkk.....',
    'kPPwPk....',
    'kpPPpk.kk.',
    '.kssk.kPPk',
    '..ss.kpPpk',
    '..ss..kss.',
    '..ss...ss.',
  ], pal);
  const tuft = sprite([
    '.G..G...G.',
    '.g.Gg..Gg.',
    'Gg.g.GGg.G',
    'g.dg.gdg.g',
  ], pal);
  const pebbles = sprite([
    '..kkk.....',
    '.kRrrk.kk.',
    'kkkkkkkrkk',
  ], pal);
  return { fern, crystal, mushrooms, tuft, pebbles };
}

// Which decoration (if any) stands on the ground tile at (tx, ty): a fixed
// pseudo-random choice so it never changes while you play
export function decorAt(tx, ty) {
  const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
  const n = h % 23;
  if (n < 3) return 'tuft';
  if (n < 5) return 'fern';
  if (n === 5) return 'crystal';
  if (n === 6) return 'mushrooms';
  if (n === 7) return 'pebbles';
  return null;
}
