// What slain enemies drop. Each entry is [item, weight]; null = nothing.
// Chances are weight / total weight of the table. Give an enemy a table
// with `this.loot = 'name'` (see entities.js). 'cheese' and 'heart' are
// picked up instantly; any other name is a backpack item from items.js.

export const LOOT_TABLES = {
  beetle: [
    ['cheese', 35],
    ['heart', 10],
    ['healthPotion', 12],
    ['manaPotion', 8],
    [null, 35],
  ],
  ant: [
    ['cheese', 40],
    ['heart', 12],
    ['healthPotion', 8],
    ['manaPotion', 8],
    [null, 32],
  ],
  bat: [
    ['cheese', 35],
    ['heart', 10],
    ['healthPotion', 12],
    ['manaPotion', 15],
    [null, 28],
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
