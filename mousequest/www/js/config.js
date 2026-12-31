// Global tuning values. Tweak these to change the game feel.

export const TILE = 16;            // tile size in pixels
export const VIEW_H = 192;         // internal screen height (12 tiles)
export const MIN_VIEW_W = 256;     // internal screen width adapts to the window aspect
export const MAX_VIEW_W = 432;
export const STEP_MS = 1000 / 60;  // fixed simulation step (60 updates / second)

export const PHYS = {
  gravity: 0.28,
  maxFall: 5.5,
  walkAccel: 0.12,
  airAccel: 0.09,
  friction: 0.2,
  maxWalk: 1.8,
  jumpVel: -5.7,          // initial jump speed (negative = up)
  jumpCut: -2.2,          // releasing H early caps upward speed -> short hops
  coyoteFrames: 6,        // can still jump this many frames after walking off a ledge
  jumpBufferFrames: 6,    // H pressed slightly before landing still jumps
};

export const PLAYER = {
  maxHp: 30,              // health pool (red orb)
  maxMana: 20,            // mana pool (blue orb)
  manaRegen: 1.5,         // mana regained per second
  contactDamage: 10,      // default damage from enemies and spikes
  heartHeal: 10,          // heart pickup heals instantly
  potionHeal: 20,         // potions restore over about a second
  potionMana: 15,
  potionRate: 0.4,        // points restored per frame while a potion works
  spellCost: 5,           // squeak wave (J)
  spellDamage: 15,
  pizzaMaxHp: 20,         // eating a pizza raises max health permanently
  flaskMaxMana: 10,       // drinking a purple flask raises max mana permanently
  spellSpeed: 3,
  startLives: 3,
  invulnFrames: 90,
  attackFrames: 16,       // total length of a needle stab
  attackActive: [3, 12],  // frames (from start) where the stab hurts
  spinFrames: 20,         // unarmed ear spin (used when no weapon is equipped)
  spinActive: [2, 16],
  spinReach: 8,           // how far the ears reach past the body on each side
  attackCooldown: 6,
  stompBounce: -4.2,
  downthrustBounce: -4.8,
  cheesePerLife: 100,
};
