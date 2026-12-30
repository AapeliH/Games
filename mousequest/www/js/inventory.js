// Backpack (grid) + belt (quick slots, keys 1-4). A slot is null or { id, count }.
// While the bag is open a cursor moves over the grid and the belt row below it:
//   H: use the item under the cursor
//   N: pick the item up / put it down (swap or merge stacks), like Diablo II

import { ITEMS } from './items.js';

export const BAG_COLS = 8;
export const BAG_ROWS = 3;
export const BELT_SIZE = 4;

export class Inventory {
  constructor() {
    this.bag = new Array(BAG_COLS * BAG_ROWS).fill(null);
    this.belt = new Array(BELT_SIZE).fill(null);
    this.cursor = { row: 0, col: 0 }; // row BAG_ROWS = the belt
    this.held = null;
  }

  // Put n items in: top up matching stacks (belt first), then empty slots
  // (belt first for belt items, like potions in Diablo II). All or nothing.
  add(id, n = 1) {
    const def = ITEMS[id];
    if (!def || this.room(id) < n) return false;
    let left = n;
    const stack = (list) => {
      for (let i = 0; i < list.length && left > 0; i++) {
        const s = list[i];
        if (s && s.id === id && s.count < def.stack) {
          const k = Math.min(left, def.stack - s.count);
          s.count += k;
          left -= k;
        }
      }
    };
    const empty = (list) => {
      for (let i = 0; i < list.length && left > 0; i++) {
        if (!list[i]) {
          const k = Math.min(left, def.stack);
          list[i] = { id, count: k };
          left -= k;
        }
      }
    };
    stack(this.belt);
    stack(this.bag);
    if (def.belt) empty(this.belt);
    empty(this.bag);
    return true;
  }

  // How many more of this item fit
  room(id) {
    const def = ITEMS[id];
    if (!def) return 0;
    const free = (list, allowEmpty) =>
      list.reduce((n, s) => n + (s ? (s.id === id ? def.stack - s.count : 0) : allowEmpty ? def.stack : 0), 0);
    return free(this.bag, true) + free(this.belt, def.belt);
  }

  // Use the item in list[index]. Returns a message to show, or null.
  use(list, index, game) {
    const slot = list[index];
    if (!slot) return null;
    const result = ITEMS[slot.id].use(game);
    if (result !== true) return result || null;
    if (--slot.count <= 0) list[index] = null;
    return null;
  }

  // ---- cursor (bag open)

  slotAt(row, col) {
    if (row < BAG_ROWS) return { list: this.bag, index: row * BAG_COLS + col };
    return { list: this.belt, index: Math.min(col, BELT_SIZE - 1) };
  }

  hovered() {
    const { list, index } = this.slotAt(this.cursor.row, this.cursor.col);
    return list[index];
  }

  moveCursor(dx, dy) {
    const c = this.cursor;
    c.row = Math.max(0, Math.min(BAG_ROWS, c.row + dy));
    const maxCol = c.row === BAG_ROWS ? BELT_SIZE - 1 : BAG_COLS - 1;
    c.col = Math.max(0, Math.min(maxCol, c.col + dx));
  }

  // Pick up / put down / swap / merge. Returns a message or null.
  pickOrPlace() {
    const { list, index } = this.slotAt(this.cursor.row, this.cursor.col);
    const slot = list[index];
    if (!this.held) {
      if (slot) {
        this.held = slot;
        list[index] = null;
      }
      return null;
    }
    if (list === this.belt && !ITEMS[this.held.id].belt) return "THAT DOESN'T FIT THE BELT";
    if (!slot) {
      list[index] = this.held;
      this.held = null;
    } else if (slot.id === this.held.id) {
      const max = ITEMS[slot.id].stack;
      const k = Math.min(this.held.count, max - slot.count);
      slot.count += k;
      this.held.count -= k;
      if (this.held.count <= 0) this.held = null;
    } else {
      list[index] = this.held;
      this.held = slot;
    }
    return null;
  }

  // Closing the bag puts a held item back. Returns false if there's no room.
  stash() {
    if (!this.held) return true;
    if (!this.add(this.held.id, this.held.count)) return false;
    this.held = null;
    return true;
  }
}
