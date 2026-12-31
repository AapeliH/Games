// Shared level pieces: 20x12 text chunks that level files may import on purpose.
// Changing a piece here changes every level that uses it. To change one level
// only, copy the piece into that level's own file instead.
//
// Tile legend:
//   ' ' empty      '#' ground       'B' brick (stab / headbutt / downthrust to break)
//   'S' stone block  '=' one-way platform  '^' spikes
//   'P' player start 'e' beetle  'b' bat  'c' cheese  'h' heart  'w' needle sword  'D' exit door
//   'p' health potion  'q' mana potion  'T' Old Snapper (turtle boss; locks the exit door)
//   'A' Grubsnout (anteater boss; locks the exit door)
//   'H' ladder (its top tile is also a one-way floor)  'a' ant  'J' jump pad
// Enemies drop random loot when slain (tables in loot.js).
// Jump reach: about 3 tiles up and 3 tiles across.

export const O = {}; // overworld pieces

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

export const C = {}; // cave pieces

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
