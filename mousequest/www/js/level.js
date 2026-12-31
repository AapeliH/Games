// Tile map: built from text "chunks" (see levels/) and queried for collisions.

import { TILE } from './config.js';

// Tile legend (characters used in levels/*.js)
//   ' '  empty          '#'  ground          'B'  brick (breakable)
//   'S'  stone block    '='  one-way platform '^' spikes
// Spawn markers (removed from the map when loaded)
//   'P'  player start   'e'  beetle   'b'  bat   'c'  cheese   'h'  heart
//   'w'  needle sword (equipment)    'D'  exit door
//   'p'  health potion   'q'  mana potion   'T'  turtle boss (Old Snapper)
//   'A'  anteater boss (Grubsnout)
export const SOLID = new Set(['#', 'B', 'S']);
export const ONE_WAY = new Set(['=']);
export const HAZARD = new Set(['^']);
const SPAWNS = new Set(['P', 'e', 'b', 'c', 'h', 'w', 'D', 'p', 'q', 'T', 'A']);

export function assembleChunks(chunks, levelName = '') {
  const height = Math.max(...chunks.map((c) => c.length));
  const rows = new Array(height).fill('');
  chunks.forEach((chunk, i) => {
    const width = Math.max(...chunk.map((r) => r.length));
    if (chunk.length !== height || chunk.some((r) => r.length !== width)) {
      console.warn(`[level ${levelName}] chunk ${i} is not rectangular (${width}x${chunk.length}); padding with spaces`);
    }
    for (let y = 0; y < height; y++) rows[y] += (chunk[y] || '').padEnd(width, ' ');
  });
  return rows;
}

export class Level {
  constructor(def) {
    this.def = def;
    this.name = def.name;
    this.theme = def.theme || 'overworld';
    const rows = assembleChunks(def.chunks, def.name);
    this.h = rows.length;
    this.w = rows[0].length;
    this.tiles = [];
    this.spawns = [];
    for (let y = 0; y < this.h; y++) {
      const row = [];
      for (let x = 0; x < this.w; x++) {
        const ch = rows[y][x];
        if (SPAWNS.has(ch)) {
          this.spawns.push({ type: ch, x, y });
          row.push(' ');
        } else {
          row.push(ch);
        }
      }
      this.tiles.push(row);
    }
    this.pixelW = this.w * TILE;
    this.pixelH = this.h * TILE;
  }

  get(tx, ty) {
    if (tx < 0 || tx >= this.w) return '#'; // level sides are walls
    if (ty < 0 || ty >= this.h) return ' '; // open sky above, pit below
    return this.tiles[ty][tx];
  }

  set(tx, ty, ch) {
    if (tx >= 0 && tx < this.w && ty >= 0 && ty < this.h) this.tiles[ty][tx] = ch;
  }

  isSolid(tx, ty) {
    return SOLID.has(this.get(tx, ty));
  }

  // Something an enemy could stand on
  isFloor(tx, ty) {
    const c = this.get(tx, ty);
    return SOLID.has(c) || ONE_WAY.has(c);
  }
}
