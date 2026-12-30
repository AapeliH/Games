// Level 3: Hilltops
// A level is an id, a name, a theme ('overworld' or 'cave') and its map, given
// as 20x12 chunks placed left to right. Use shared pieces from pieces.js, write
// your own chunks right here, or mix both. Tile legend: see pieces.js.

import { O } from './pieces.js';

export default {
  id: 'hilltops',
  name: 'LEVEL 3 - HILLTOPS',
  theme: 'overworld',
  chunks: [O.start, O.spikes, O.towers, O.gaps, O.platforms, O.towers, O.exit],
};
