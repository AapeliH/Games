// Spells the mouse can cast with J (magic). K switches between known spells.
// To add a spell: add it here (name, mana cost, damage, icon drawing and a
// projectile class from entities.js), then teach it with game.learnSpell(id),
// e.g. as a quest reward (quests.js).

import { SqueakWave, Fireball } from './entities.js';
import { PLAYER } from './config.js';

export const SPELLS = {
  squeak: {
    name: 'SQUEAK WAVE',
    cost: PLAYER.spellCost,
    damage: PLAYER.spellDamage,
    color: '#90e8ff',
    projectile: SqueakWave,
    // 12x12 icon for the HUD
    icon(ctx, x, y) {
      const ARC = [0, 1, 2, 2, 2, 2, 2, 2, 1, 0];
      ['#ffffff', '#90e8ff', '#5090d0'].forEach((col, a) => {
        ctx.fillStyle = col;
        ARC.forEach((o, i) => ctx.fillRect(x + 2 + a * 3 + o, y + 1 + i, 1, 1));
      });
    },
  },
  fireball: {
    name: 'FIREBALL',
    cost: 8,
    damage: 20,
    range: 4 * 16, // flies 4 blocks, then burns out
    color: '#ff9030',
    projectile: Fireball,
    icon(ctx, x, y) {
      const rows = [
        '....r.......',
        '...ro..r....',
        '..roor.or...',
        '..royorror..',
        '.roryyoyor..',
        '.royyyyyor..',
        'royywwyyyor.',
        'royywwwyyor.',
        '.royyyyyyor.',
        '.rooyyyyor..',
        '..rrooorr...',
        '....rrr.....',
      ];
      const pal = { r: '#c02010', o: '#f07020', y: '#ffd040', w: '#ffffe0' };
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (!pal[row[i]]) continue;
          ctx.fillStyle = pal[row[i]];
          ctx.fillRect(x + i, y + j, 1, 1);
        }
      });
    },
  },
};
