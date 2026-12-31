// Pixel art defined as text. Each character is one pixel, looked up in PAL.
// '.' is transparent. Edit the strings below to redraw the characters.

export const PAL = {
  k: '#101018', // outline
  w: '#ffffff',
  g: '#a0a0b4', // mouse fur
  G: '#6c6c80',
  p: '#ff98b0', // pink ears / nose
  r: '#d83020', // red tunic
  R: '#901818',
  y: '#f8d838', // cheese
  o: '#d08818',
  v: '#9048d0', // beetle shell
  V: '#5a2890',
  l: '#d0a0ff',
  d: '#6a3a88', // bat wing
  e: '#40404c', // empty heart
  s: '#a8b4c8', // needle steel
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function makeSprite(rows, pal = PAL) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = pal[rows[y][x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

export function flipH(src) {
  const c = canvas(src.width, src.height);
  const ctx = c.getContext('2d');
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// returns { r: facing right, l: facing left }
const pair = (rows, pal = PAL) => {
  const r = makeSprite(rows, pal);
  return { r, l: flipH(r) };
};

// ------------------------------------------------------------------ mouse
// 16x16, facing right. Built from head + body + legs so frames stay consistent.
const M_HEAD = [
  '.kkkk....kkkk...',
  'kggggk..kggggk..',
  'kgppgk..kgppgk..',
  'kgppgkkkkgppgk..',
  'kggggggggggggk..',
  '.kkggggggggggk..',
  '...kggggggwkgk..',
  '...kggggggwkggkk',
  '...kgggggggggggp',
  '....kggggggggkk.',
];
const M_BODY = [
  '.....krrrrrk....',
  '....krrrrrrrk...',
  '...kgkrrrrrkgk..',
  'k..kkkRRRRRkkk..',
];
const M_BODY_ATTACK = [
  '.....krrrrrk....',
  '....krrrrrrrkk..',
  '....krrrrrrkgggk',
  'k...kkRRRRRkkkk.',
];
const M_LEGS = {
  stand: ['k....kgk.kgk....', '.kkkkkkk.kkkk...'],
  walk1: ['k...kgk...kgk...', '.kkkkk....kkkk..'],
  walk2: ['k.....kgkgk.....', '.kkkk.kkkkkk....'],
  jump: ['k...kgkk.kgkk...', '.kkk............'],
  down: ['k....kgkgk......', '.kk..kkkkk......'],
};

// Facing the camera, used mid ear-spin
const M_FRONT = [
  '.kkkk......kkkk.',
  'kggggk....kggggk',
  'kgppgk....kgppgk',
  'kgppgkkkkkkgppgk',
  'kggggggggggggggk',
  '.kkggggggggggkk.',
  '...kgwkggkwgk...',
  '...kgwkggkwgk...',
  '...kggggggggk...',
  '....kgggpggk....',
  '.....krrrrk.....',
  '....krrrrrrk....',
  '...kgkrrrrkgk...',
  '...kkkRRRRkkk...',
  '....kgk..kgk....',
  '...kkkk..kkkk...',
];

// Seen from behind, used when walking north on the overworld
const M_BACK = [
  '.kkkk......kkkk.',
  'kggggk....kggggk',
  'kgGGgk....kgGGgk',
  'kgGGgkkkkkkgGGgk',
  'kggggggggggggggk',
  '.kkggggggggggkk.',
  '...kggggggggk...',
  '...kggggggggk...',
  '...kggggggggk...',
  '....kggggggk....',
  '.....krrrrk.....',
  '....krrrrrrk....',
  '...kgkrrrrkgk...',
  '...kkkRRRRkkk...',
  '....kgkkkkgk....',
  '...kkkk.kkkkk...',
];

// ------------------------------------------------------------------ equipment
const NEEDLE = [
  '...........w',
  '..........sw',
  '.........sw.',
  '........sw..',
  '.......sw...',
  '......sw....',
  '.....sw.....',
  '..oosw......',
  '..o.o.......',
  '.o.oo.......',
  'o...........',
];

// Potion; 'x' / 'X' are swapped for the liquid colour
const POTION = [
  '..kkkk..',
  '..knnk..',
  '...kk...',
  '..kwxk..',
  '.kxxxxk.',
  'kxwxxxXk',
  'kxxxxxXk',
  'kxxxxXXk',
  '.kXXXXk.',
  '..kkkk..',
];

// round-bottomed flask with a cork (purple: raises max mana)
const FLASK = [
  '...kk...',
  '..knnk..',
  '..kwxk..',
  '..kxxk..',
  '.kwxxxk.',
  'kwxxxxxk',
  'kxxxxxXk',
  'kxxxxXXk',
  '.kXXXXk.',
  '..kkkk..',
];

const STICK = [
  '..........kk',
  '.........knk',
  '........knk.',
  '.......knk..',
  '......knk...',
  '.....knk....',
  '....knk.....',
  '...knk......',
  '..knk.......',
  '.knk........',
  'knk.........',
  'kk..........',
];

const PIZZA = [
  'kkkkkkkkkkkk',
  'knnnnnnnnnnk',
  'kyyryyyyyryk',
  '.kyyyyryyyk.',
  '.kyryyyyyyk.',
  '..kyyyyyrk..',
  '..kyyryyyk..',
  '...kyyyyk...',
  '...kyyrk....',
  '....kyyk....',
  '....kyk.....',
  '.....k......',
];

// ------------------------------------------------------------------ enemies
const BEETLE_TOP = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '......kkkkk.....',
  '....kkvvvvvkk...',
  '...kvlvvvvvvvk..',
  '..kvllvvvvvvvvk.',
  '..kvlvvvvvvvvkkk',
  '..kvvvvvvvvvkwwk',
  '..kkVVVVVVVVkwkk',
  '...kkkkkkkkkkkk.',
];
const BEETLE_1 = [...BEETLE_TOP, '...k..k..k..k...', '..k..k..k..k....'];
const BEETLE_2 = [...BEETLE_TOP, '...k..k..k..k...', '....k..k..k..k..'];

// red forest ant, facing right (16x8)
const ANT_TOP = [
  '...........l..l.',
  '............ll..',
  '..kkkk..kkk.kkk.',
  '.kaAAak.kAakkAwk',
  '.kaaAakkkaakkaak',
  '.kaaaak.kkk.kkk.',
  '..kkkk..........',
];
// bright red body and amber legs so the ants read against the dark bark
const ANT_PAL = { k: '#3a0c08', a: '#d83820', A: '#ff8a5a', w: '#ffffff', l: '#f0a050' };
const ANT_1 = [...ANT_TOP, '...l..l.l.l..l..', '..l..l...l..l...'];
const ANT_2 = [...ANT_TOP, '..l..l..l..l.l..', '...l..l.l.l..l..'];

const BAT_UP = [
  'k.............k.',
  'kk...........kk.',
  'kdk..k...k..kdk.',
  'kddk.kk.kk.kddk.',
  'kdddkkkkkkkdddk.',
  'kddddkwkwkddddk.',
  '.kdddkkkkkdddk..',
  '..kddkkpkkddk...',
  '...kk.kkk.kk....',
];
const BAT_DOWN = [
  '.....kk.kk......',
  '.....kkkkk......',
  '....kkwkwkk.....',
  '...kdkkpkkdk....',
  '..kddkkkkkddk...',
  '.kdddk...kdddk..',
  'kdddk.....kdddk.',
  'kddk.......kddk.',
  'kk...........kk.',
];

// ------------------------------------------------------------------ items / HUD
const CHEESE = [
  '......kk....',
  '....kkyyk...',
  '..kkyyyyyk..',
  'kkyyoyyyyyk.',
  'kyyyyyyyoyyk',
  'kyoyyyyyyyyk',
  'kyyyyyoyyyyk',
  'kyyyyyyyyoyk',
  'kkkkkkkkkkkk',
];
const HEART = ['.kk.kk.', 'kwrkrrk', 'krrrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'];
const HEART_EMPTY = ['.kk.kk.', 'keekeek', 'keeeeek', 'keeeeek', '.keeek.', '..kek..', '...k...'];
const CHEESE_ICON = ['....kk..', '..kkyyk.', 'kkyyyoyk', 'kyoyyyyk', 'kyyyyoyk', 'kkkkkkkk'];
const HEAD_ICON = ['kk....kk', 'kpk..kpk', 'kggkkggk', '.kggggk.', '.kwggwk.', '..kgpgk.', '...kkk..'];

export function buildSprites() {
  const mouse = {};
  for (const [name, legs] of Object.entries(M_LEGS)) mouse[name] = pair([...M_HEAD, ...M_BODY, ...legs]);
  mouse.attack = pair([...M_HEAD, ...M_BODY_ATTACK, ...M_LEGS.stand]);
  mouse.attackAir = pair([...M_HEAD, ...M_BODY_ATTACK, ...M_LEGS.jump]);

  return {
    mouse,
    mouseFront: makeSprite(M_FRONT),
    mouseBack: makeSprite(M_BACK),
    needle: makeSprite(NEEDLE),
    stick: makeSprite(STICK, { ...PAL, n: '#b07038' }),
    pizza: makeSprite(PIZZA, { ...PAL, n: '#d89040' }),
    flask: makeSprite(FLASK, { ...PAL, n: '#a06030', x: '#b058f0', X: '#6020a0' }),
    potionRed: makeSprite(POTION, { ...PAL, n: '#a06030', x: '#f04040', X: '#901818' }),
    potionBlue: makeSprite(POTION, { ...PAL, n: '#a06030', x: '#4890ff', X: '#1c3c98' }),
    beetle1: pair(BEETLE_1),
    beetle2: pair(BEETLE_2),
    ant1: pair(ANT_1, ANT_PAL),
    ant2: pair(ANT_2, ANT_PAL),
    batUp: pair(BAT_UP),
    batDown: pair(BAT_DOWN),
    cheese: makeSprite(CHEESE),
    heart: makeSprite(HEART),
    heartEmpty: makeSprite(HEART_EMPTY),
    cheeseIcon: makeSprite(CHEESE_ICON),
    headIcon: makeSprite(HEAD_ICON),
  };
}

// ------------------------------------------------------------------ 5x5 bitmap font
const GLYPHS = {
  A: '0111010001111111000110001',
  B: '1111010001111101000111110',
  C: '0111110000100001000001111',
  D: '1111010001100011000111110',
  E: '1111110000111101000011111',
  F: '1111110000111101000010000',
  G: '0111110000100111000101111',
  H: '1000110001111111000110001',
  I: '1111100100001000010011111',
  J: '0011100001000011000101110',
  K: '1000110010111001001010001',
  L: '1000010000100001000011111',
  M: '1000111011101011000110001',
  N: '1000111001101011001110001',
  O: '0111010001100011000101110',
  P: '1111010001111101000010000',
  Q: '0111010001101011001001101',
  R: '1111010001111101001010001',
  S: '0111110000011100000111110',
  T: '1111100100001000010000100',
  U: '1000110001100011000101110',
  V: '1000110001100010101000100',
  W: '1000110001101011101110001',
  X: '1000101010001000101010001',
  Y: '1000101010001000010000100',
  Z: '1111100010001000100011111',
  0: '0111010011101011100101110',
  1: '0010001100001000010001110',
  2: '1111000001011101000011111',
  3: '1111000001011100000111110',
  4: '1001010010111110001000010',
  5: '1111110000111100000111110',
  6: '0111010000111101000101110',
  7: '1111100001000100010000100',
  8: '0111010001011101000101110',
  9: '0111010001011110000101110',
  ':': '0000000100000000010000000',
  '-': '0000000000011100000000000',
  '!': '0010000100001000000000100',
  '.': '0000000000000000000000100',
  '/': '0000100010001000100010000',
  '?': '0111010001001100000000100',
  "'": '0010000100000000000000000',
  ',': '0000000000000000010001000',
};
const GLYPH_PIXELS = {};
for (const [ch, bits] of Object.entries(GLYPHS)) {
  const b = bits.replace(/\s/g, '');
  const pts = [];
  for (let i = 0; i < 25; i++) if (b[i] === '1') pts.push([i % 5, Math.floor(i / 5)]);
  GLYPH_PIXELS[ch] = pts;
}

export function textWidth(text, scale = 1) {
  return text.length * 6 * scale - scale;
}

export function drawText(ctx, text, x, y, color = '#fff', scale = 1, shadow = '#000') {
  const str = String(text).toUpperCase();
  const pass = (col, ox, oy) => {
    ctx.fillStyle = col;
    for (let i = 0; i < str.length; i++) {
      const pts = GLYPH_PIXELS[str[i]];
      if (!pts) continue;
      const gx = x + i * 6 * scale + ox;
      for (const [px, py] of pts) ctx.fillRect(gx + px * scale, y + py * scale + oy, scale, scale);
    }
  };
  if (shadow) pass(shadow, scale, scale);
  pass(color, 0, 0);
}
