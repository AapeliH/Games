// Levels are built from 20x12 text chunks placed side by side.
// Rearrange, copy or add chunks to build new stages. Legend:
//   ' ' empty      '#' ground       'B' brick (stab / headbutt / downthrust to break)
//   'S' stone block  '=' one-way platform  '^' spikes
//   'P' player start 'e' beetle  'b' bat  'c' cheese  'h' heart  'w' needle sword  'D' exit door
// Enemies drop random loot when slain (tables in loot.js).
// Jump reach: about 3 tiles up and 3 tiles across.

const O = {}; // overworld chunks

O.start = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '         BBBB       ',
  '                    ',
  '                    ',
  '  P         c c  e  ',
  '####################',
  '####################',
];

O.gaps = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '           c  c     ',
  '                    ',
  '          =====     ',
  '     c              ',
  '    ===      b      ',
  '###      ######  ###',
  '###      ######  ###',
];

O.bricks = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '       BBBBB        ',
  '                    ',
  '                  Sw',
  '    e    e      SSS ',
  '####################',
  '####################',
];

O.spikes = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '               c    ',
  '  S           ===   ',
  '  SS  ^^^  b        ',
  '####################',
  '####################',
];

O.platforms = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '      b       b     ',
  '                    ',
  '   c c c            ',
  '  =======     B     ',
  '                    ',
  '        e   B  e    ',
  '######  ############',
  '######  ############',
];

O.towers = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '        b           ',
  '             c      ',
  '            SSS     ',
  '     c      SSS  b  ',
  '    SSS    SSSS     ',
  '  e SSS  eSSSSS  e  ',
  '####################',
  '####################',
];

O.exit = [
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '             SSS    ',
  '            SSSS    ',
  '           SSSSS    ',
  '  c c c   SSSSSS  D ',
  '####################',
  '####################',
];

const C = {}; // cave chunks

C.start = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '        B   B       ',
  '                    ',
  '                    ',
  '  P    b     e   c  ',
  '####################',
  '####################',
];

C.climb = [
  '####################',
  '#####      #########',
  '                    ',
  '                    ',
  '            c       ',
  '                    ',
  '                    ',
  '           ===      ',
  '     ==         b   ',
  '  b          ^^     ',
  '###   ##############',
  '###   ##############',
];

C.vault = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '      BBBBB         ',
  '      B c B         ',
  '      B   B         ',
  '  e   B c B  b   D  ',
  '####################',
  '####################',
];

export const LEVELS = [
  {
    name: 'LEVEL 1 - MEADOW',
    theme: 'overworld',
    chunks: [O.start, O.gaps, O.bricks, O.spikes, O.platforms, O.gaps, O.exit],
  },
  {
    name: 'LEVEL 2 - CAVE',
    theme: 'cave',
    chunks: [C.start, C.climb, C.vault],
  },
  {
    name: 'LEVEL 3 - HILLTOPS',
    theme: 'overworld',
    chunks: [O.start, O.spikes, O.towers, O.gaps, O.platforms, O.towers, O.exit],
  },
];
