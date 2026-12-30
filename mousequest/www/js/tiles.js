// Procedurally drawn 16x16 tiles, one palette per level theme.

import { TILE } from './config.js';
import { canvas } from './gfx.js';

export const THEMES = {
  overworld: {
    dirt: '#c8743c', dirtDark: '#8a4a20', dirtLight: '#e8a060',
    top: '#58d050', topLight: '#a8f070', topDark: '#207820',
    outline: '#101018',
    brick: '#c85010', brickLight: '#f09060', mortar: '#3a1408',
    stone: '#a0a8c0', stoneLight: '#e0e8f8', stoneDark: '#586078',
  },
  cave: {
    dirt: '#4a3a6a', dirtDark: '#2a1e42', dirtLight: '#6a5a90',
    top: '#7a6aa8', topLight: '#b8a8e8', topDark: '#3a2a5a',
    outline: '#0a0614',
    brick: '#3a5aa0', brickLight: '#7898e0', mortar: '#0c1430',
    stone: '#6a7088', stoneLight: '#a0a8c0', stoneDark: '#34384a',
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

const Q_GLYPH = ['..kkkk..', '.kk..kk.', '.....kk.', '....kk..', '...kk...', '...kk...', '........', '...kk...'];

function block(T, fill, light, shadow, glyph, glyphCol) {
  return tile((px) => {
    px(0, 0, T.outline, 16, 16);
    px(1, 1, fill, 14, 14);
    px(1, 1, light, 14, 1);
    px(1, 1, light, 1, 14);
    px(1, 14, shadow, 14, 1);
    px(14, 1, shadow, 1, 14);
    for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) px(x, y, T.outline);
    if (glyph) {
      glyph.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch === 'k') {
            px(4 + x + 1, 4 + y + 1, shadow);
            px(4 + x, 4 + y, glyphCol);
          }
        })
      );
    }
  });
}

export function buildTileset(themeName) {
  const T = THEMES[themeName] || THEMES.overworld;

  const ground = tile((px) => {
    px(0, 0, T.dirt, 16, 16);
    const r = rng(7);
    for (let i = 0; i < 12; i++) px(Math.floor(r() * 15), Math.floor(r() * 16), T.dirtDark, 2, 1);
    for (let i = 0; i < 6; i++) px(Math.floor(r() * 16), Math.floor(r() * 16), T.dirtLight);
  });

  const groundTop = tile((px, ctx) => {
    ctx.drawImage(ground, 0, 0);
    px(0, 0, T.outline, 16, 1);
    px(0, 1, T.topLight, 16, 1);
    px(0, 2, T.top, 16, 3);
    for (let x = 0; x < 16; x++) {
      if (x % 4 === 1 || x % 4 === 2) {
        px(x, 5, T.top);
        px(x, 6, T.topDark);
      } else {
        px(x, 5, T.topDark);
      }
    }
  });

  const brick = tile((px) => {
    px(0, 0, T.brick, 16, 16);
    px(0, 0, T.mortar, 16, 1);
    px(0, 8, T.mortar, 16, 1);
    px(0, 1, T.brickLight, 16, 1);
    px(0, 9, T.brickLight, 16, 1);
    for (let y = 1; y < 8; y++) { px(4, y, T.mortar); px(12, y, T.mortar); }
    for (let y = 9; y < 16; y++) { px(0, y, T.mortar); px(8, y, T.mortar); }
  });

  const q = [
    block(T, '#f8b800', '#fff0a0', '#b06800', Q_GLYPH, '#fff8e0'),
    block(T, '#f8d050', '#fff8c0', '#c08010', Q_GLYPH, '#ffffff'),
  ];
  const used = block(T, '#a05828', '#c88050', '#683010');
  const stone = block(T, T.stone, T.stoneLight, T.stoneDark);

  const plat = tile((px) => {
    px(0, 0, '#3a1c08', 16, 6);
    px(0, 1, '#f8d080', 16, 1);
    px(0, 2, '#e0a040', 16, 3);
    px(0, 1, '#3a1c08', 1, 4);
    px(8, 1, '#3a1c08', 1, 4);
    px(3, 6, '#3a1c08', 2, 3);
    px(11, 6, '#3a1c08', 2, 3);
  });

  const spike = tile((px) => {
    for (const cx of [4, 12]) {
      for (let y = 6; y < 16; y++) {
        const hw = Math.round(((y - 6) / 9) * 3.5);
        for (let x = cx - hw - 1; x <= cx + hw; x++) {
          const edge = x === cx - hw - 1 || x === cx + hw || y === 15;
          px(x, y, edge ? T.outline : x < cx ? '#ffffff' : '#b8c0d0');
        }
      }
    }
  });

  const door = tile((px) => {
    const inside = (x, y) =>
      x >= 1 && x <= 14 && y >= 1 && y <= 31 && (y >= 8 || (x - 7.5) ** 2 + (y - 8) ** 2 <= 6.8 ** 2);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 16; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || y === 31;
        if (edge) px(x, y, '#101018');
        else px(x, y, x === 5 || x === 10 ? '#5a3010' : x < 5 ? '#b06830' : '#905020');
      }
    }
    px(11, 19, '#f8d838', 2, 2);
    px(4, 11, '#f8d838', 3, 2); // little cheese sign
    px(5, 10, '#f8d838', 2, 1);
  }, 16, 32);

  return { ground, groundTop, brick, q, used, stone, plat, spike, door };
}
