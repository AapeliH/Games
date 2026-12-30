// Level 2: Cave of Echoes
// A level is an id, a name, a theme ('overworld' or 'cave') and its map, given
// as 20x12 chunks placed left to right. This level keeps all of its chunks in
// this file. Tile legend: see pieces.js (plus 'p' health potion, 'q' mana potion,
// 'T' the turtle boss).
//
// Route: entrance -> climb over a pit -> spike pit crossed on ledges -> brick vault
// -> rest stop -> Old Snapper's arena -> exit (locked until the boss is beaten).

const entrance = [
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

const climb = [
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

const spikePit = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '          c         ',
  '         ===        ',
  '                    ',
  '    ===        ===  ',
  '  e                 ',
  '          b         ',
  '#####  ^^^^^^  #####',
  '####################',
];

const vault = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '      BBBBB         ',
  '      B c B         ',
  '      B q B         ',
  '  e   B c B  b    e ',
  '####################',
  '####################',
];

const restStop = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '       =====        ',
  '                    ',
  '   h     p     c    ',
  '####################',
  '####################',
];

const arena = [
  '####################',
  '####################',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '                    ',
  '   ===        ===   ',
  '#                  #',
  '#             T    #',
  '####################',
  '####################',
];

const exit = [
  '####################',
  '####################',
  '                   #',
  '                   #',
  '                   #',
  '                   #',
  '                   #',
  '                   #',
  '                   #',
  '    c c c      D   #',
  '####################',
  '####################',
];

export default {
  id: 'cave',
  name: 'LEVEL 2 - CAVE OF ECHOES',
  theme: 'cave',
  chunks: [entrance, climb, spikePit, vault, restStop, arena, exit],
};
