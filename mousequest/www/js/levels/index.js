// Level registry. To add a level:
//   1. create js/levels/<id>.js (copy an existing one as a template)
//   2. import it here and add it to LEVELS
//   3. put an entrance for it on the overworld (entrances in worldmap.js)
// The order of LEVELS only matters for the title-screen backdrop (first level)
// and the service worker's file list; the overworld links levels by id.

import meadow from './meadow.js';
import cave from './cave.js';
import hilltops from './hilltops.js';
import bigtree from './bigtree.js';

export const LEVELS = [meadow, cave, hilltops, bigtree];

export const LEVELS_BY_ID = {};
for (const def of LEVELS) {
  if (LEVELS_BY_ID[def.id]) console.warn(`[levels] duplicate level id '${def.id}'`);
  LEVELS_BY_ID[def.id] = def;
}

export function getLevel(id) {
  const def = LEVELS_BY_ID[id];
  if (!def) throw new Error(`[levels] unknown level id '${id}'`);
  return def;
}
