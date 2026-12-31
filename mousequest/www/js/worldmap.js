// Open-world overworld: the mouse walks freely (top-down) and discovers level
// entrances, signs and landmarks. Walk onto an entrance and press H / Enter to
// play that level. Every level can be entered at any time and replayed.

import { TILE, VIEW_H } from './config.js';
import { LEVELS, LEVELS_BY_ID } from './levels/index.js';
import { canvas, makeSprite, drawText, textWidth } from './gfx.js';
import { sfx } from './audio.js';
import { talkQuest, questAlert } from './quests.js';

// ------------------------------------------------------------------ world data
// Terrain legend
//   '.' grass   ',' sand path   'f' flowers   '=' bridge        (walkable)
//   '~' water   'T' tree        'm' mountain  'r' rock          (blocked)
//   '1'-'9' level entrance (see entrances)   'a'-'z' sign (see signs)
//   'H' home (start point is the tile below it)   'X' old tower (landmark)
//   'W' wizard (a character, see npcs)
export const WORLD = {
  name: 'GREEN VALE',
  terrain: [
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    '~~...r...................~~...T............~',
    '~~.mmmmmmmmmmmmmmmmmmm...~~................~',
    '~..mmmmmmmmmmmmmmmmmmm...~~.....g.4........~',
    '~..mmmmmmmmmmmmmmmmmmm...~~......TTTTT.....~',
    '~....mmmmmmmmm2mmmmmm.f..~~................~',
    '~.............,.......f..~~...f............~',
    '~.............,...f......~~.T..f..fX.......~',
    '~..r..........,..........~~..r...f.,....T..~',
    '~......f......,,,,,,,,,,,==,,,,,,,,,.......~',
    '~.TTTTTTTTT...,fTTTTTTTT.~~..fe.....T..TTT.~',
    '~.TTTTTTTTT..T,.TTTTTTTT.~~............TTT.~',
    '~T............,.c........~~............TTT.~',
    '~............,,..........~~............TTT.~',
    '~....f.......,...........~~..r.............~',
    '~..f...f.....,...........~~.f..............~',
    '~............,f.f........~~~~~~~~~~~~~~~~~~~',
    '~.......f....,...........~~~~~~~~~~~~~~~~~~~',
    '~.....f......,,,,,,,,,,,,,,,......r........~',
    '~............,.............,.TTTTTTTTTTTTT.~',
    '~............,.....f.......,.T.............~',
    '~.f...a......,.b...........,.T.T.TTTTTTTTT.~',
    '~...H........,1.......r....,WT.T.......fTT.~',
    '~...,,,,,,,,,,.........T...,dT.TTTTTTTTT.T.~',
    '~...f..............f.......,,,,..........T.~',
    '~.........r..................T,....3.....T~~',
    '~.........................................~~',
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  ],
  // entrance character -> level id (a file in js/levels/), and how it looks
  // ('door', 'cave', 'stairs' or 'tree')
  entrances: {
    1: { level: 'meadow', look: 'door' },
    2: { level: 'cave', look: 'cave' },
    3: { level: 'hilltops', look: 'stairs' },
    4: { level: 'bigtree', look: 'tree' },
  },
  signs: {
    a: ['WELCOME HOME, LITTLE MOUSE!', 'THE MEADOW GATE IS JUST EAST.', 'BEWARE OF BEETLES. SPIN YOUR EARS!'],
    b: ['MEADOW GATE', 'A SHORT WALK THROUGH THE GRASS.'],
    c: ['NORTH: CAVE OF ECHOES', 'EAST: BRIDGE TO THE OLD TOWER', 'SOUTH-EAST: THE HILLTOP WOODS'],
    d: ['THE HILLTOP STAIRS HIDE', 'SOMEWHERE IN THESE WOODS...'],
    g: ['THE BIG TREE', 'THE OLDEST TREE IN THE FOREST.', 'SOMETHING SNIFFS AROUND ITS ROOTS...'],
    e: ['THE OLD TOWER', 'ITS DOOR IS SEALED BY MAGIC.', 'COME BACK LATER...'],
  },
  // characters you can talk to; `quest` is a key of QUESTS in quests.js
  npcs: {
    W: { name: 'ZANDOR THE WIZARD', look: 'wizard', quest: 'fireball' },
  },
  landmarks: {
    H: { name: 'MOUSE HOLE', lines: ['YOUR COZY HOME.', 'IT SMELLS LIKE CHEESE.'] },
    X: { name: 'OLD TOWER', lines: ['THE DOOR WILL NOT BUDGE.', 'COMING SOON!'] },
  },
};

const WIZARD = [
  '.......kk.......',
  '......kppk..y...',
  '.....kpppk..k...',
  '....kpyppk..k...',
  '...kppppppk.k...',
  '..kkkkkkkkkkk...',
  '....kssssk..k...',
  '....kswswk..k...',
  '....kwwwwk..k...',
  '...kpwwwwpkkk...',
  '..kppwwwwppsk...',
  '..kpppwwpppkk...',
  '..kppppppppk....',
  '..kpppyppppk....',
  '..kppppppppk....',
  '..kkkkkkkkkk....',
];

const WALK_SPEED = 1.25;
const WALKABLE = new Set(['.', ',', 'f', '=']);
const FACING = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const isSign = (c) => c >= 'a' && c <= 'z';
const isEntrance = (c) => c >= '1' && c <= '9';

// ------------------------------------------------------------------ art

// Night palette, matching the dark ruins look of the levels
const N = {
  grass: '#1f3c35', grass2: '#213e37', grassDot: '#2c5244', grassHi: '#3a6450',
  path: '#4a4658', pathDark: '#3e3a4c', pathLight: '#5a566a',
  water: '#0e2a3e', waterHi: '#2a7088', shore: '#2a3a44',
  treeDark: '#0c2018', tree: '#1a4030', treeLight: '#2e6048', trunk: '#3a2416',
  mountainBase: '#1a2a2a', rockDark: '#141420', rock: '#3a3c58', rockMid: '#2c2e46', snow: '#8a98b8',
  wood: '#4a3020', woodLight: '#7a5232', woodDark: '#24160c',
  outline: '#08080f', lamp: '#f8c048', lampLight: '#fff0a0', teal: '#58e0d0',
  flowers: ['#b080f0', '#58e0d0', '#f0a0c0'],
};

const MAP_PAL = {
  p: '#5030a8', s: '#e0a888', w: '#e8e8f8', b: '#5a3418',
  k: '#08080f', y: '#d8a830', o: '#a06818', G: '#34364e', g: '#4e5070', e: '#101018', r: '#7048b8',
  L: '#f8d070', t: '#58e0d0',
};

// the mouse hole: a cheese-coloured mound with a warmly lit doorway
const HOME = [
  '..........kk....',
  '........kkyyk...',
  '......kkyyyyk...',
  '....kkyyoyyyyk..',
  '..kkyyyyyyyoyk..',
  'kkyyyyyyyyyyyyk.',
  'kyyoyyyyyyyyyyk.',
  'kyyyyyykkkyyoyk.',
  'kyyyyykLLLkyyyk.',
  'kyoyykLLLLLkyyk.',
  'kyyyykLLLLLkyyk.',
  'kkkkkkkkkkkkkkk.',
];

// the old tower: dark stone, a purple pennant and a glowing teal window
const TOWER = [
  '.......kk.......',
  '.......krrk.....',
  '.......krk......',
  '.......k........',
  'kkk.kkk..kkk.kkk',
  'kGk.kGk..kGk.kGk',
  'kGkkkGkkkkGkkkGk',
  'kGGGGGGktkGGGGGk',
  'kGGgGGGktkGGgGGk',
  'kGGGGGkkkkGGGGGk',
  'kGGGGkeeeekGGGGk',
  'kGgGkeeeeeekGgGk',
  'kGGGkeeeeeekGGGk',
  'kkkkkkkkkkkkkkkk',
];

// Lights on the map (screen-space glows drawn each frame): tile chars that glow
const LIGHTS = { H: '#f8c048', X: '#58e0d0', W: '#b080f0' };
const ENTRANCE_LIGHT = '#f8c048';

// A soft round glow, pre-rendered once per colour
const glowCache = {};
function glowSprite(color, r = 22) {
  if (glowCache[color]) return glowCache[color];
  const c = canvas(r * 2, r * 2);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  for (let i = 4; i >= 1; i--) {
    ctx.globalAlpha = 0.08;
    const rr = (r * i) / 4;
    for (let y = -rr; y < rr; y++) {
      const w = Math.round(Math.sqrt(rr * rr - y * y));
      ctx.fillRect(r - w, Math.round(r + y), w * 2, 1);
    }
  }
  return (glowCache[color] = c);
}

function drawTile(px, ctx, rows, tx, ty, variant, sprites) {
  const ch = rows[ty][tx];
  const X = tx * TILE;
  const Y = ty * TILE;
  const at = (x, y) => (rows[y] && rows[y][x]) || '~';

  if (ch === '~' || ch === '=') {
    px(X, Y, N.water, TILE, TILE);
    for (let i = 0; i < 2; i++) px(X + ((variant * 4 + i * 6 + tx * 3) % 12), Y + 4 + i * 8, N.waterHi, 4, 1);
    if ((tx * 7 + ty * 3) % 11 === 0) px(X + 8, Y + 9 + variant, '#a8f0e8', 1, 1); // moon glint
    if (ch === '=') {
      px(X, Y + 2, N.woodDark, TILE, 12);
      for (let x = 0; x < 16; x += 4) px(X + x, Y + 3, N.wood, 3, 10);
      px(X, Y + 3, N.woodLight, TILE, 1);
      px(X, Y + 2, '#545a6e', 1, 12); // iron rails
      px(X, Y + 13, '#545a6e', TILE, 1);
    }
    return;
  }

  // ground: dark grass, or a cobbled stone path
  if (ch === ',') {
    // worn stone path: scattered flat stones on packed earth
    px(X, Y, N.pathDark, TILE, TILE);
    const stones = [[1, 1, 5, 4], [8, 2, 6, 3], [3, 7, 4, 3], [10, 8, 5, 4], [1, 12, 6, 3], [9, 13, 4, 2]];
    for (const [x, y, w, h] of stones) {
      const jx = (tx * 3 + y) % 2, jy = (ty * 5 + x) % 2;
      px(X + x + jx, Y + y + jy, N.path, w, h);
      px(X + x + jx, Y + y + jy, N.pathLight, w - 1, 1);
    }
  } else {
    px(X, Y, (tx + ty) % 2 ? N.grass : N.grass2, TILE, TILE);
    px(X + ((tx * 7) % 13), Y + ((ty * 5) % 13), N.grassDot, 2, 1);
    px(X + ((tx * 3 + 6) % 13), Y + ((ty * 11 + 4) % 13), N.grassHi, 1, 2);
  }
  // muddy shore by the water
  if (at(tx, ty - 1) === '~') px(X, Y, N.shore, TILE, 2);
  if (at(tx, ty + 1) === '~') px(X, Y + 14, N.shore, TILE, 2);
  if (at(tx - 1, ty) === '~') px(X, Y, N.shore, 2, TILE);
  if (at(tx + 1, ty) === '~') px(X + 14, Y, N.shore, 2, TILE);

  const mountain = () => {
    for (let r = 0; r < 14; r++) {
      const half = Math.round(r * 0.55);
      for (let x = 7 - half; x <= 8 + half; x++) {
        const edge = x === 7 - half || x === 8 + half || r === 13;
        px(X + x, Y + 2 + r, edge ? N.rockDark : r < 3 ? N.snow : x < 8 ? N.rock : N.rockMid);
      }
    }
    px(X + 3, Y + 14, '#2e5a40', 3, 1); // moss at the foot
  };

  if (ch === 'T') {
    for (let dy = -6; dy <= 6; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > 38) continue;
        px(X + 8 + dx, Y + 7 + dy, d2 > 26 ? N.treeDark : dx + dy < -3 ? N.treeLight : N.tree);
      }
    }
    px(X + 7, Y + 13, N.trunk, 2, 3);
  } else if (ch === 'f') {
    // glowing night flowers
    px(X + 3, Y + 4, N.flowers[0], 2, 2);
    px(X + 10, Y + 8, N.flowers[1], 2, 2);
    px(X + 5, Y + 11, N.flowers[2], 2, 2);
  } else if (ch === 'm') {
    px(X, Y, N.mountainBase, TILE, TILE);
    mountain();
  } else if (ch === 'r') {
    px(X + 4, Y + 7, N.outline, 8, 7);
    px(X + 5, Y + 8, N.rockMid, 6, 5);
    px(X + 5, Y + 8, N.rock, 3, 1);
    px(X + 9, Y + 8, '#2e5a40', 2, 1); // moss
  } else if (isSign(ch)) {
    px(X + 7, Y + 9, N.woodDark, 2, 7);
    px(X + 2, Y + 2, N.woodDark, 12, 8);
    px(X + 3, Y + 3, N.woodLight, 10, 6);
    px(X + 4, Y + 4, N.woodDark, 8, 1);
    px(X + 4, Y + 6, N.woodDark, 6, 1);
  } else if (ch === 'H') {
    ctx.drawImage(sprites.home, X, Y + 3);
  } else if (ch === 'X') {
    ctx.drawImage(sprites.tower, X, Y + 1);
  } else if (WORLD.npcs[ch]) {
    ctx.drawImage(sprites[WORLD.npcs[ch].look], X, Y);
  } else if (isEntrance(ch)) {
    const look = (WORLD.entrances[ch] || {}).look;
    if (look === 'cave') {
      px(X, Y, N.mountainBase, TILE, TILE);
      mountain();
      px(X + 4, Y + 9, N.outline, 8, 7);
      px(X + 5, Y + 8, N.outline, 6, 1);
      px(X + 5, Y + 10, '#000000', 6, 6);
      px(X + 3, Y + 8, N.lamp, 1, 2); // a lantern by the cave mouth
    } else if (look === 'stairs') {
      for (const [y, x0, x1] of [[3, 5, 10], [7, 3, 12], [11, 1, 14]]) {
        px(X + x0 - 1, Y + y - 1, N.outline, x1 - x0 + 3, 5);
        px(X + x0, Y + y, N.rock, x1 - x0 + 1, 3);
        px(X + x0, Y + y, N.snow, x1 - x0 + 1, 1);
      }
    } else if (look === 'tree') {
      // a great trunk with a leafy crown and a glowing hollow at its roots
      px(X + 4, Y + 5, N.outline, 8, 11);
      px(X + 5, Y + 5, N.wood, 6, 11);
      px(X + 5, Y + 5, N.woodLight, 1, 11);
      px(X + 3, Y + 14, N.wood, 2, 2);
      px(X + 11, Y + 14, N.wood, 2, 2);
      for (let y = 0; y < 9; y++) {
        for (let x = 0; x < 16; x++) {
          const d2 = ((x - 7.5) / 8) ** 2 + ((y - 4) / 4.6) ** 2;
          if (d2 > 1) continue;
          px(X + x, Y + y, d2 > 0.7 ? N.treeDark : N.tree);
        }
      }
      px(X + 6, Y + 11, '#000000', 4, 5);
      px(X + 7, Y + 10, '#000000', 2, 1);
      px(X + 9, Y + 13, N.lamp, 1, 1);
    } else {
      // mossy mound with an arched wooden door
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d2 = (x - 7.5) ** 2 + (y - 16) ** 2;
          if (d2 > 64) continue;
          px(X + x, Y + y, d2 > 50 ? N.treeDark : N.tree);
        }
      }
      px(X + 5, Y + 9, N.outline, 6, 7);
      px(X + 6, Y + 10, N.wood, 4, 6);
      px(X + 6, Y + 10, N.woodLight, 1, 6);
      px(X + 8, Y + 13, N.lamp, 1, 1);
    }
  }
}

function renderTerrain(world, variant, sprites) {
  const rows = world.terrain;
  const c = canvas(rows[0].length * TILE, rows.length * TILE);
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  for (let ty = 0; ty < rows.length; ty++) {
    for (let tx = 0; tx < rows[0].length; tx++) drawTile(px, ctx, rows, tx, ty, variant, sprites);
  }
  return c;
}

// ------------------------------------------------------------------ the overworld

export class WorldMap {
  constructor(game, world = WORLD) {
    this.game = game;
    this.def = world;
    this.rows = world.terrain;
    this.w = this.rows[0].length;
    this.h = this.rows.length;
    this.pixelW = this.w * TILE;
    this.pixelH = this.h * TILE;
    if (this.rows.some((r) => r.length !== this.w)) console.warn('[worldmap] terrain rows have different lengths');
    const sprites = { home: makeSprite(HOME, MAP_PAL), tower: makeSprite(TOWER, MAP_PAL), wizard: makeSprite(WIZARD, MAP_PAL) };
    this.terrain = [renderTerrain(world, 0, sprites), renderTerrain(world, 1, sprites)];
    this.entranceTiles = [];
    this.npcTiles = [];
    this.lights = [];     // glowing spots: home, tower, wizard, entrances
    this.fireflies = [];  // drift around the flower patches
    for (let ty = 0; ty < this.h; ty++) {
      for (let tx = 0; tx < this.w; tx++) {
        const c = this.rows[ty][tx];
        if (c === 'H') this.spawn = { tx, ty: ty + 1 };
        if (world.npcs[c]) this.npcTiles.push({ tx, ty, ...world.npcs[c] });
        if (LIGHTS[c]) this.lights.push({ x: tx * TILE + 8, y: ty * TILE + 10, color: LIGHTS[c] });
        if (isEntrance(c)) this.lights.push({ x: tx * TILE + 8, y: ty * TILE + 11, color: ENTRANCE_LIGHT, small: true });
        if (c === 'f' && (tx + ty) % 2 === 0) this.fireflies.push({ x: tx * TILE + 8, y: ty * TILE + 8, phase: (tx * 13 + ty * 7) % 64 });
        if (isEntrance(c)) this.entranceTiles.push({ tx, ty, ch: c, ...world.entrances[c] });
      }
    }
    this.checkLinks();
    this.t = 0;
    this.reset();
  }

  // Warn about entrances and levels that don't match up
  checkLinks() {
    for (const e of this.entranceTiles) {
      if (!this.def.entrances[e.ch]) console.warn(`[worldmap] entrance '${e.ch}' at ${e.tx},${e.ty} is not listed in entrances`);
      else if (!LEVELS_BY_ID[e.level]) console.warn(`[worldmap] entrance '${e.ch}' opens unknown level '${e.level}'`);
    }
    for (const def of LEVELS) {
      if (!this.entranceTiles.some((e) => e.level === def.id)) console.warn(`[worldmap] level '${def.id}' has no entrance on the map`);
    }
  }

  reset() {
    // the mouse's feet: a 10x8 box
    this.x = this.spawn.tx * TILE + 3;
    this.y = this.spawn.ty * TILE + 6;
    this.facing = 'down';
    this.moving = false;
    this.dialog = null;
    this.message = null;
    this.focus = null;
  }

  tile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return '~';
    return this.rows[ty][tx];
  }

  walkable(c) {
    return WALKABLE.has(c) || isEntrance(c);
  }

  boxFree(x, y) {
    const x0 = Math.floor(x / TILE), x1 = Math.floor((x + 9.99) / TILE);
    const y0 = Math.floor(y / TILE), y1 = Math.floor((y + 7.99) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) if (!this.walkable(this.tile(tx, ty))) return false;
    }
    return true;
  }

  flash(text) {
    this.message = { text, t: 200 };
  }

  // What the mouse can interact with: the entrance it stands on, or the
  // sign / landmark / entrance right in front of it.
  findFocus() {
    const cx = this.x + 5;
    const cy = this.y + 4;
    const [dx, dy] = FACING[this.facing];
    const spots = [
      [Math.floor(cx / TILE), Math.floor(cy / TILE)],
      [Math.floor((cx + dx * 10) / TILE), Math.floor((cy + dy * 9) / TILE)],
    ];
    for (const [tx, ty] of spots) {
      const c = this.tile(tx, ty);
      if (isEntrance(c) && this.def.entrances[c] && LEVELS_BY_ID[this.def.entrances[c].level]) {
        const level = this.def.entrances[c].level;
        return { kind: 'level', level, name: LEVELS_BY_ID[level].name, cleared: this.game.cleared.has(level) };
      }
      const npc = this.def.npcs[c];
      if (npc) return { kind: 'talk', name: npc.name, quest: npc.quest };
      if (isSign(c) && this.def.signs[c]) return { kind: 'read', name: 'SIGN', lines: this.def.signs[c] };
      if (this.def.landmarks[c]) return { kind: 'read', ...this.def.landmarks[c] };
    }
    return null;
  }

  update(inp) {
    this.t++;
    if (this.message && --this.message.t <= 0) this.message = null;
    const confirm = inp.pressed('jump') || inp.pressed('start') || inp.pressed('action');

    if (this.dialog) {
      if (confirm || inp.pressed('back')) this.dialog = null;
      return;
    }

    let dx = (inp.held('right') ? 1 : 0) - (inp.held('left') ? 1 : 0);
    let dy = (inp.held('down') ? 1 : 0) - (inp.held('up') ? 1 : 0);
    this.moving = dx !== 0 || dy !== 0;
    if (this.moving) {
      if (dx && dy) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }
      if (dx) this.facing = dx > 0 ? 'right' : 'left';
      else this.facing = dy > 0 ? 'down' : 'up';
      const nx = this.x + dx * WALK_SPEED;
      if (this.boxFree(nx, this.y)) this.x = nx;
      const ny = this.y + dy * WALK_SPEED;
      if (this.boxFree(this.x, ny)) this.y = ny;
    }

    this.focus = this.findFocus();
    if (confirm && this.focus) {
      if (this.focus.kind === 'level') this.game.enterLevel(this.focus.level);
      else if (this.focus.kind === 'talk') {
        const before = this.game.quests[this.focus.quest];
        const lines = talkQuest(this.game, this.focus.quest);
        this.dialog = { title: this.focus.name, lines };
        if (before !== 'done' && this.game.quests[this.focus.quest] === 'done') sfx.learn();
        else sfx.mapStep();
      } else {
        this.dialog = { title: this.focus.name, lines: this.focus.lines };
        sfx.mapStep();
      }
    }
  }

  camera(viewW) {
    const fit = (pos, view, size) =>
      size <= view ? -Math.round((view - size) / 2) : Math.round(Math.max(0, Math.min(size - view, pos - view / 2)));
    return { x: fit(this.x + 5, viewW, this.pixelW), y: fit(this.y + 4, VIEW_H, this.pixelH) };
  }

  render(ctx) {
    const g = this.game;
    const W = g.viewW;
    const cam = this.camera(W);
    ctx.fillStyle = N.water;
    ctx.fillRect(0, 0, W, VIEW_H);
    ctx.drawImage(this.terrain[(this.t >> 5) % 2], -cam.x, -cam.y);

    // warm and teal lights glowing in the dark, flickering slightly
    for (const l of this.lights) {
      const r = l.small ? 14 : 22 + ((this.t >> 3) % 2);
      ctx.drawImage(glowSprite(l.color, r), Math.round(l.x - r - cam.x), Math.round(l.y - r - cam.y));
    }
    // fireflies drifting over the flower patches
    ctx.fillStyle = '#d8ff90';
    for (const f of this.fireflies) {
      const a = (this.t + f.phase * 7) / 40;
      if (Math.sin(a * 3 + f.phase) < -0.3) continue; // blink
      ctx.fillRect(Math.round(f.x + Math.sin(a) * 10 - cam.x), Math.round(f.y + Math.cos(a * 1.3) * 6 - cam.y), 1, 1);
    }

    // cleared entrances get a floating cheese
    const bob = (this.t >> 4) % 2;
    for (const e of this.entranceTiles) {
      if (g.cleared.has(e.level)) ctx.drawImage(g.sprites.cheeseIcon, e.tx * TILE + 4 - cam.x, e.ty * TILE - 8 - bob - cam.y);
    }

    // characters with something new to say get a bobbing "!"
    for (const n of this.npcTiles) {
      const col = n.quest && questAlert(g, n.quest);
      if (!col) continue;
      const x = n.tx * TILE + 7 - cam.x;
      const y = n.ty * TILE - 9 - bob - cam.y;
      ctx.fillStyle = '#101018';
      ctx.fillRect(x - 1, y - 1, 4, 9);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 2, 4);
      ctx.fillRect(x, y + 5, 2, 2);
    }

    // the mouse
    const s = g.sprites;
    let spr;
    if (this.facing === 'up') spr = s.mouseBack;
    else if (this.facing === 'down') spr = s.mouseFront;
    else spr = s.mouse[this.moving ? ((this.t >> 3) % 2 ? 'walk1' : 'walk2') : 'stand'][this.facing === 'right' ? 'r' : 'l'];
    const step = this.moving && (this.facing === 'up' || this.facing === 'down') ? (this.t >> 3) % 2 : 0;
    ctx.drawImage(spr, Math.round(this.x - 3 - cam.x), Math.round(this.y + 8 - 16 - cam.y - step));

    this.drawUi(ctx, W);
  }

  drawUi(ctx, W) {
    const band = (y, h) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, y, W, h);
    };
    band(VIEW_H - 18, 18);
    drawText(ctx, this.def.name, 6, VIEW_H - 12, '#a8d8ff');
    const done = `CLEARED ${LEVELS.filter((l) => this.game.cleared.has(l.id)).length}/${LEVELS.length}`;
    drawText(ctx, done, W - textWidth(done) - 6, VIEW_H - 12, '#80e0ff');

    if (this.focus && !this.dialog) {
      const f = this.focus;
      const verb = f.kind === 'level' ? (f.cleared ? 'REPLAY' : 'ENTER') : f.kind === 'talk' ? 'TALK' : 'READ';
      const action = `${this.game.input.label('jump')}: ${verb}`;
      band(VIEW_H - 30, 12);
      drawText(ctx, f.name, 6, VIEW_H - 27);
      drawText(ctx, action, W - textWidth(action) - 6, VIEW_H - 27, '#f8d838');
    }

    if (this.dialog) {
      const lines = this.dialog.lines;
      const bw = Math.min(W - 16, 236);
      const bh = 22 + lines.length * 10;
      const bx = Math.round((W - bw) / 2);
      const by = VIEW_H - 24 - bh;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#101028';
      ctx.fillRect(bx, by, bw, bh);
      drawText(ctx, this.dialog.title, bx + 8, by + 6, '#f8d838');
      lines.forEach((line, i) => drawText(ctx, this.game.input.fmt(line), bx + 8, by + 18 + i * 10));
    }

    if (this.message && (this.message.t >> 3) % 4 !== 0) {
      const m = this.message.text;
      band(60, 20);
      drawText(ctx, m, Math.round((W - textWidth(m)) / 2), 67, '#f8d838');
    }
  }
}
