// What slain enemies drop. Each entry is [item, weight]; null = nothing.
// Chances are weight / total weight of the table. Give an enemy a table
// with `this.loot = 'name'` (see entities.js). Item names are created in
// Game.dropLoot() (game.js).

export const LOOT_TABLES = {
  beetle: [
    ['cheese', 40],
    ['heart', 15],
    [null, 45],
  ],
  bat: [
    ['cheese', 45],
    ['heart', 20],
    [null, 35],
  ],
};

export function rollLoot(tableName, rand = Math.random) {
  const table = LOOT_TABLES[tableName];
  if (!table) return null;
  const total = table.reduce((sum, [, w]) => sum + w, 0);
  let r = rand() * total;
  for (const [item, w] of table) {
    if ((r -= w) < 0) return item;
  }
  return null;
}
