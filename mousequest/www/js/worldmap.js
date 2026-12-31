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
    '~..mmmmmmmmmmmmmmmmmmm...~~................~',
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
  // ('door', 'cave' or 'stairs')
  entrances: {
    1: { level: 'meadow', look: 'door' },
    2: { level: 'cave', look: 'cave' },
    3: { level: 'hilltops', look: 'stairs' },
  },
  signs: {
    a: ['WELCOME HOME, LITTLE MOUSE!', 'THE MEADOW GATE IS JUST EAST.', 'BEWARE OF BEETLES. SPIN YOUR EARS!'],
    b: ['MEADOW GATE', 'A SHORT WALK THROUGH THE GRASS.'],
    c: ['NORTH: CAVE OF ECHOES', 'EAST: BRIDGE TO THE OLD TOWER', 'SOUTH-EAST: THE HILLTOP WOODS'],
    d: ['THE HILLTOP STAIRS HIDE', 'SOMEWHERE IN THESE WOODS...'],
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

const MAP_PAL = {
  p: '#6038c0', s: '#f0b890', w: '#f0f0f8', b: '#704018',
  k: '#101018', y: '#f8d838', o: '#d08818', G: '#6c6c80', g: '#a0a0b4', e: '#28283a', r: '#d83020',
};

const HOME = [
  '..........kk....',
  '........kkyyk...',
  '......kkyyyyk...',
  '....kkyyoyyyyk..',
  '..kkyyyyyyyoyk..',
  'kkyyyyyyyyyyyyk.',
  'kyyoyyyyyyyyyyk.',
  'kyyyyyykkkyyoyk.',
  'kyyyyykkkkkyyyk.',
  'kyoyykkkkkkkyyk.',
  'kyyyykkkkkkkyyk.',
  'kkkkkkkkkkkkkkk.',
];

const TOWER = [
  '.......kk.......',
  '.......krrk.....',
  '.......krk......',
  '.......k........',
  'kkk.kkk..kkk.kkk',
  'kGk.kGk..kGk.kGk',
  'kGkkkGkkkkGkkkGk',
  'kGGGGGGGGGGGGGGk',
  'kGGgGGGGGGGGgGGk',
  'kGGGGGkkkkGGGGGk',
  'kGGGGkeeeekGGGGk',
  'kGgGkeeeeeekGgGk',
  'kGGGkeeeeeekGGGk',
  'kkkkkkkkkkkkkkkk',
];

function drawTile(px, ctx, rows, tx, ty, variant, sprites) {
  const ch = rows[ty][tx];
  const X = tx * TILE;
  const Y = ty * TILE;
  const at = (x, y) => (rows[y] && rows[y][x]) || '~';

  if (ch === '~' || ch === '=') {
    px(X, Y, '#3878d8', TILE, TILE);
    for (let i = 0; i < 2; i++) px(X + ((variant * 4 + i * 6 + tx * 3) % 12), Y + 4 + i * 8, '#a8d8ff', 4, 1);
    if (ch === '=') {
      px(X, Y + 2, '#3a1c08', TILE, 12);
      for (let x = 0; x < 16; x += 4) px(X + x, Y + 3, '#c88840', 3, 10);
      px(X, Y + 3, '#e8b060', TILE, 1);
    }
    return;
  }

  // ground
  const grass = (tx + ty) % 2 ? '#70c048' : '#78c850';
  if (ch === ',') {
    px(X, Y, '#e0c070', TILE, TILE);
    px(X + ((tx * 7) % 13), Y + ((ty * 5) % 13), '#c0a050', 2, 1);
    px(X + ((tx * 3 + 6) % 13), Y + ((ty * 11 + 4) % 13), '#c0a050', 2, 1);
  } else {
    px(X, Y, grass, TILE, TILE);
  }
  // sandy shore
  if (at(tx, ty - 1) === '~') px(X, Y, '#e8d890', TILE, 2);
  if (at(tx, ty + 1) === '~') px(X, Y + 14, '#e8d890', TILE, 2);
  if (at(tx - 1, ty) === '~') px(X, Y, '#e8d890', 2, TILE);
  if (at(tx + 1, ty) === '~') px(X + 14, Y, '#e8d890', 2, TILE);

  const mountain = () => {
    for (let r = 0; r < 14; r++) {
      const half = Math.round(r * 0.55);
      for (let x = 7 - half; x <= 8 + half; x++) {
        const edge = x === 7 - half || x === 8 + half || r === 13;
        px(X + x, Y + 2 + r, edge ? '#303040' : r < 4 ? '#ffffff' : x < 8 ? '#b0b0c0' : '#8080a0');
      }
    }
  };

  if (ch === 'T') {
    for (let dy = -6; dy <= 6; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > 38) continue;
        px(X + 8 + dx, Y + 7 + dy, d2 > 26 ? '#185028' : dx + dy < -3 ? '#68d070' : '#38a048');
      }
    }
    px(X + 7, Y + 13, '#704018', 2, 3);
  } else if (ch === 'f') {
    px(X + 3, Y + 4, '#ffffff', 2, 2);
    px(X + 10, Y + 8, '#ffe040', 2, 2);
    px(X + 5, Y + 11, '#ff80a0', 2, 2);
  } else if (ch === 'm') {
    px(X, Y, '#5a8a40', TILE, TILE);
    mountain();
  } else if (ch === 'r') {
    px(X + 4, Y + 7, '#101018', 8, 7);
    px(X + 5, Y + 8, '#a0a0b0', 6, 5);
    px(X + 5, Y + 8, '#d0d0e0', 3, 1);
  } else if (isSign(ch)) {
    px(X + 7, Y + 9, '#3a1c08', 2, 7);
    px(X + 2, Y + 2, '#3a1c08', 12, 8);
    px(X + 3, Y + 3, '#d8a860', 10, 6);
    px(X + 4, Y + 4, '#7a4a20', 8, 1);
    px(X + 4, Y + 6, '#7a4a20', 6, 1);
  } else if (ch === 'H') {
    ctx.drawImage(sprites.home, X, Y + 3);
  } else if (ch === 'X') {
    ctx.drawImage(sprites.tower, X, Y + 1);
  } else if (WORLD.npcs[ch]) {
    ctx.drawImage(sprites[WORLD.npcs[ch].look], X, Y);
  } else if (isEntrance(ch)) {
    const look = (WORLD.entrances[ch] || {}).look;
    if (look === 'cave') {
      px(X, Y, '#5a8a40', TILE, TILE);
      mountain();
      px(X + 4, Y + 9, '#101018', 8, 7);
      px(X + 5, Y + 8, '#101018', 6, 1);
      px(X + 5, Y + 10, '#000000', 6, 6);
    } else if (look === 'stairs') {
      for (const [y, x0, x1] of [[3, 5, 10], [7, 3, 12], [11, 1, 14]]) {
        px(X + x0 - 1, Y + y - 1, '#303040', x1 - x0 + 3, 5);
        px(X + x0, Y + y, '#a0a8c0', x1 - x0 + 1, 3);
        px(X + x0, Y + y, '#e0e8f8', x1 - x0 + 1, 1);
      }
    } else {
      // grassy mound with a wooden door
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d2 = (x - 7.5) ** 2 + (y - 16) ** 2;
          if (d2 > 64) continue;
          px(X + x, Y + y, d2 > 50 ? '#185028' : '#48a048');
        }
      }
      px(X + 5, Y + 9, '#101018', 6, 7);
      px(X + 6, Y + 10, '#a06030', 4, 6);
      px(X + 8, Y + 13, '#f8d838', 1, 1);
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
    for (let ty = 0; ty < this.h; ty++) {
      for (let tx = 0; tx < this.w; tx++) {
        const c = this.rows[ty][tx];
        if (c === 'H') this.spawn = { tx, ty: ty + 1 };
        if (world.npcs[c]) this.npcTiles.push({ tx, ty, ...world.npcs[c] });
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
    ctx.fillStyle = '#3878d8';
    ctx.fillRect(0, 0, W, VIEW_H);
    ctx.drawImage(this.terrain[(this.t >> 5) % 2], -cam.x, -cam.y);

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
