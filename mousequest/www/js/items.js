// Items that go into the backpack / belt. To add an item:
//   1. add an entry here (sprite = a key returned by buildSprites() in gfx.js)
//   2. drop it from enemies via loot.js, or place it some other way
// use(game) returns true when the item is consumed, or a short message
// (shown above the mouse) when it can't be used right now.

import { PLAYER } from './config.js';

// Weapons: what N does and how hard it hits. 'ears' is used when nothing is held.
//   attack 'spin' = ear spin around the mouse, 'stab' = forward thrust (+ downthrust)
//   reach = how far a stab reaches in front of the mouse, in pixels
export const WEAPONS = {
  ears: { name: 'EAR SPIN', short: 'EARS', damage: 10, attack: 'spin' },
  needle: { name: 'NEEDLE SWORD', short: 'NEEDLE', damage: 15, attack: 'stab', reach: 15, color: '#e8f0ff', shade: '#58687c' },
  stick: { name: 'TURTLE STICK', short: 'STICK', damage: 20, attack: 'stab', reach: 20, color: '#c08040', shade: '#5a3010' },
};

export const ITEMS = {
  healthPotion: {
    name: 'HEALTH POTION',
    sprite: 'potionRed',
    stack: 5,       // how many fit in one slot
    belt: true,     // may sit in the quick belt
    use(game) {
      const p = game.player;
      if (game.state !== 'play') return 'USE IT IN A LEVEL';
      if (p.hp + p.healLeft >= p.maxHp) return 'HEALTH IS FULL';
      p.healLeft += PLAYER.potionHeal; // restored over about a second
      return true;
    },
  },
  manaPotion: {
    name: 'MANA POTION',
    sprite: 'potionBlue',
    stack: 5,
    belt: true,
    use(game) {
      const p = game.player;
      if (game.state !== 'play') return 'USE IT IN A LEVEL';
      if (p.mana + p.manaLeft >= p.maxMana) return 'MANA IS FULL';
      p.manaLeft += PLAYER.potionMana;
      return true;
    },
  },
  pizza: {
    name: 'PIZZA - MAX HEALTH +20',
    sprite: 'pizza',
    stack: 3,
    belt: false,
    use(game) {
      game.raiseMaxHp(PLAYER.pizzaMaxHp);
      return true;
    },
  },
  manaFlask: {
    name: 'FLASK - MAX MANA +10',
    sprite: 'flask',
    stack: 3,
    belt: false,
    use(game) {
      game.raiseMaxMana(PLAYER.flaskMaxMana);
      return true;
    },
  },
  // Weapons in the bag: using one puts it in your paws (the old one goes to the bag)
  needle: { name: 'NEEDLE SWORD', sprite: 'needle', stack: 1, belt: false, weapon: 'needle', use: (game) => game.equip('needle') },
  stick: { name: 'TURTLE STICK', sprite: 'stick', stack: 1, belt: false, weapon: 'stick', use: (game) => game.equip('stick') },
};
