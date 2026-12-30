// Level 1: Meadow
// A level is an id, a name, a theme ('overworld' or 'cave') and its map, given
// as 20x12 chunks placed left to right. Use shared pieces from pieces.js, write
// your own chunks right here, or mix both. Tile legend: see pieces.js.

import { O } from './pieces.js';

export default {
  id: 'meadow',
  name: 'LEVEL 1 - MEADOW',
  theme: 'overworld',
  chunks: [O.start, O.gaps, O.bricks, O.spikes, O.platforms, O.gaps, O.exit],
};
