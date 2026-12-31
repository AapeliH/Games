// Level 3: Hilltops
// A level is an id, a name, a theme ('overworld' or 'cave') and its map, given
// as 20x12 chunks placed left to right. Use shared pieces from pieces.js, write
// your own chunks right here, or mix both. Tile legend: see pieces.js.
//
// Ends in Grubsnout the anteater's arena (two chunks wide, walled in so the
// boss can't wander off); the exit door is locked until it is beaten.

import { O } from './pieces.js';

// a breather before the boss
const camp = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '       =====        ',
  '                    ',
  '   h     p     q    ',
  '####################',
  '####################',
];

const arenaWest = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '     ====           ',
  '#                   ',
  '#                   ',
  '####################',
  '####################',
];

const arenaEast = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '           ====     ',
  '                   #',
  '   A               #',
  '####################',
  '####################',
];

const exit = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '  c c c       D     ',
  '####################',
  '####################',
];

export default {
  id: 'hilltops',
  name: 'LEVEL 3 - HILLTOPS',
  theme: 'overworld',
  chunks: [O.start, O.spikes, O.towers, O.gaps, O.platforms, O.towers, camp, arenaWest, arenaEast, exit],
};
