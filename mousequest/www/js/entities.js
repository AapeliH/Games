// Enemies and pickups. To add a new enemy: extend Enemy, give it update() and
// draw(), then register its map character in Game.spawn() (game.js).

import { Entity, overlap } from './entity.js';
import { ITEMS } from './items.js';
import { TILE, PHYS, PLAYER } from './config.js';
import { sfx } from './audio.js';

const drawAt = (ctx, img, wx, wy, cam) => ctx.drawImage(img, Math.round(wx - cam.x), Math.round(wy - cam.y));

// ---------------------------------------------------------------- enemies

export class Enemy extends Entity {
  constructor(x, y, w, h) {
    super(x, y, w, h);
    this.hp = 10;
    this.maxHp = 10;
    this.score = 100;
    this.stompable = true;
    this.stompDamage = 99;  // landing on it from above (99 = always kills)
    this.hurtTimer = 0;
    this.hurtFrames = 14;   // can't be hurt again for this long after a hit
    this.knockback = true;
    this.awake = false;
    this.loot = null;       // loot table name, see loot.js
    this.drops = null;      // items always dropped the first time it is beaten (bosses)
    this.damage = PLAYER.contactDamage;
  }

  get invulnerable() {
    return false;
  }

  // Returns true if the hit landed
  hurt(game, dmg, dir) {
    if (this.hurtTimer > 0 || this.dead) return false;
    if (this.invulnerable) {
      sfx.bump();
      game.sparkle(this.cx, this.y + 4);
      this.hurtTimer = 10;
      return false;
    }
    const dealt = Math.min(dmg, this.hp);
    this.hp -= dmg;
    this.hurtTimer = this.hurtFrames;
    if (this.knockback) this.vx = dir * 1.5;
    game.damageText(dealt, this.cx, this.y - 2);
    if (this.hp <= 0) {
      this.dead = true;
      game.poof(this.cx, this.cy);
      game.addScore(this.score, this.cx, this.y - 10);
      game.dropLoot(this);
      if (this.boss) game.bossDefeated(this);
    }
    return true;
  }

  // Optional extra hitbox that hurts the mouse (e.g. a weapon swing); null = none
  attackBox() {
    return null;
  }

  // Only simulate enemies near the screen
  checkAwake(game) {
    if (!this.awake && this.x < game.cam.x + game.viewW + 32 && this.x + this.w > game.cam.x - 32) this.awake = true;
    return this.awake;
  }
}

export class Beetle extends Enemy {
  constructor(tx, ty) {
    super(tx * TILE + 1, ty * TILE + TILE - 10, 14, 10);
    this.dir = -1;
    this.speed = 0.45;
    this.loot = 'beetle';
  }

  update(game) {
    if (!this.checkAwake(game)) return;
    if (this.hurtTimer > 0) this.hurtTimer--;
    else this.vx = this.dir * this.speed;
    this.vy = Math.min(this.vy + PHYS.gravity, PHYS.maxFall);
    this.move(game.level);
    if (this.hitWall) this.dir = -this.hitWall;
    if (this.onGround && this.hurtTimer === 0) {
      // turn around at ledges
      const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
      if (!game.level.isFloor(Math.floor(aheadX / TILE), Math.floor((this.y + this.h + 1) / TILE))) this.dir = -this.dir;
    }
    if (this.y > game.level.pixelH + 32) this.dead = true;
  }

  draw(ctx, game) {
    if (this.hurtTimer > 0 && this.hurtTimer % 4 < 2) return;
    const f = (game.frame >> 3) % 2 ? 'beetle2' : 'beetle1';
    drawAt(ctx, game.sprites[f][this.dir > 0 ? 'r' : 'l'], this.x - 1, this.y + this.h - 16, game.cam);
  }
}

// Forest ant: scurries along branches, turns at edges and walls. Quicker than
// a beetle; some are 'fast' (map char 'a' always spawns a normal one).
export class Ant extends Enemy {
  constructor(tx, ty, speed = 0.7) {
    super(tx * TILE + 2, ty * TILE + TILE - 7, 12, 7);
    this.dir = (tx + ty) % 2 ? 1 : -1;
    this.speed = speed;
    this.score = 120;
    this.loot = 'ant';
  }

  update(game) {
    if (!this.checkAwake(game)) return;
    if (this.hurtTimer > 0) this.hurtTimer--;
    else this.vx = this.dir * this.speed;
    this.vy = Math.min(this.vy + PHYS.gravity, PHYS.maxFall);
    this.move(game.level);
    if (this.hitWall) this.dir = -this.hitWall;
    if (this.onGround && this.hurtTimer === 0) {
      const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
      if (!game.level.isFloor(Math.floor(aheadX / TILE), Math.floor((this.y + this.h + 1) / TILE))) this.dir = -this.dir;
    }
    if (this.y > game.level.pixelH + 32) this.dead = true;
  }

  draw(ctx, game) {
    if (this.hurtTimer > 0 && this.hurtTimer % 4 < 2) return;
    const f = (game.frame >> 2) % 2 ? 'ant2' : 'ant1';
    drawAt(ctx, game.sprites[f][this.dir > 0 ? 'r' : 'l'], this.x - 2, this.y + this.h - 9, game.cam);
  }
}

// Jump pad (map char 'J'): a bouncy mushroom. Land on it to be launched high.
export class JumpPad extends Entity {
  constructor(tx, ty) {
    super(tx * TILE + 1, ty * TILE + 8, 14, 8);
    this.squash = 0;
  }

  update(game) {
    if (this.squash > 0) this.squash--;
    const p = game.player;
    if (p.vy > 0 && !p.climbing && overlap(p, this) && p.y + p.h - p.vy <= this.y + 4) {
      p.y = this.y - p.h;
      p.bounce(-8.6); // about 8 tiles up
      this.squash = 12;
      sfx.jump();
      sfx.stomp();
    }
  }

  draw(ctx, game) {
    const sx = Math.round(this.x - game.cam.x);
    const sy = Math.round(this.y - game.cam.y);
    const sq = this.squash > 6 ? 3 : this.squash > 0 ? 1 : 0;
    // stem
    ctx.fillStyle = '#101018';
    ctx.fillRect(sx + 4, sy + 3, 6, 5);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(sx + 5, sy + 4, 4, 4);
    // cap (flattens when squashed)
    const capY = sy - 2 + sq;
    ctx.fillStyle = '#101018';
    ctx.fillRect(sx - 1, capY, 16, 7 - sq);
    ctx.fillRect(sx + 1, capY - 1, 12, 1);
    ctx.fillStyle = '#c83070';
    ctx.fillRect(sx, capY + 1, 14, 5 - sq);
    ctx.fillStyle = '#f06aa0';
    ctx.fillRect(sx + 1, capY + 1, 10, 1);
    ctx.fillStyle = '#ffe0f0';
    ctx.fillRect(sx + 3, capY + 2, 2, 2 - (sq > 1 ? 1 : 0));
    ctx.fillRect(sx + 9, capY + 2, 2, 1);
    // up arrow hint
    if (!sq && (game.frame >> 4) % 2) {
      ctx.fillStyle = '#ffe890';
      ctx.fillRect(sx + 6, sy - 8, 2, 3);
      ctx.fillRect(sx + 5, sy - 7, 4, 1);
    }
  }
}

export class Bat extends Enemy {
  constructor(tx, ty) {
    super(tx * TILE + 2, ty * TILE + 4, 12, 8);
    this.homeY = this.y;
    this.mode = 'hang';
    this.t = 0;
    this.score = 150;
    this.loot = 'bat';
  }

  update(game) {
    if (!this.checkAwake(game)) return;
    if (this.hurtTimer > 0) this.hurtTimer--;
    const p = game.player;
    const dx = p.cx - this.cx;
    if (this.mode === 'hang') {
      this.y = this.homeY + Math.sin(game.frame * 0.05 + this.x) * 3;
      if (Math.abs(dx) < 90) this.mode = 'swoop';
    } else {
      // flutter toward the player in a wavy line (bats ignore walls)
      this.t++;
      this.vx = Math.max(-0.9, Math.min(0.9, this.vx + Math.sign(dx) * 0.04));
      this.vy = Math.sin(this.t * 0.09) * 1.1 + Math.sign(p.cy - this.cy) * 0.35;
      this.x += this.vx;
      this.y += this.vy;
    }
    this.facing = dx > 0 ? 1 : -1;
  }

  draw(ctx, game) {
    if (this.hurtTimer > 0 && this.hurtTimer % 4 < 2) return;
    const up = (game.frame >> 3) % 2 === 0;
    const spr = up ? game.sprites.batUp : game.sprites.batDown;
    drawAt(ctx, spr.r, this.x - 2, this.y - (up ? 4 : 6), game.cam);
  }
}

// ---------------------------------------------------------------- pickups
// Placed in the map they sit still (cheese bobs). Created with makeDrop()
// they pop out of a slain enemy, fall, and vanish after a few seconds.

const DROP_LIFE = 480;   // frames a dropped item stays (8 s)
const DROP_BLINK = 120;  // blinks during the last 2 s

export class Pickup extends Entity {
  constructor(x, y, w, h) {
    super(x, y, w, h);
    this.dropped = false;
    this.life = Infinity;
  }

  // Centre the item on (cx, cy) and toss it upward
  makeDrop(cx, cy) {
    this.x = cx - this.w / 2;
    this.y = cy - this.h / 2;
    this.dropped = true;
    this.vy = -2.8;
    this.vx = (Math.random() - 0.5) * 1.2;
    this.life = DROP_LIFE;
    return this;
  }

  updateDrop(game) {
    this.vy = Math.min(this.vy + 0.2, 4);
    this.move(game.level);
    if (this.onGround) this.vx *= 0.8;
    if (--this.life <= 0 || this.y > game.level.pixelH) this.dead = true;
  }

  hidden(game) {
    return this.dropped && this.life < DROP_BLINK && (game.frame >> 2) % 2 === 0;
  }
}

export class Cheese extends Pickup {
  constructor(tx = 0, ty = 0) {
    super(tx * TILE + 2, ty * TILE + 4, 12, 9);
    this.baseY = this.y;
  }
  update(game) {
    if (this.dropped) this.updateDrop(game);
    else this.y = this.baseY + Math.round(Math.sin((game.frame + this.x) * 0.08) * 1.5);
  }
  collect(game) {
    this.dead = true;
    game.addCheese(1);
    sfx.cheese();
    game.sparkle(this.cx, this.cy);
  }
  draw(ctx, game) {
    if (!this.hidden(game)) drawAt(ctx, game.sprites.cheese, this.x, this.y, game.cam);
  }
}

export class HeartItem extends Pickup {
  constructor(tx = 0, ty = 0) {
    super(tx * TILE + 4, ty * TILE + 8, 8, 7);
  }
  update(game) {
    if (this.dropped) return this.updateDrop(game);
    this.vy = Math.min(this.vy + 0.2, 3);
    this.move(game.level);
  }
  collect(game) {
    this.dead = true;
    game.player.hp = Math.min(game.player.maxHp, game.player.hp + PLAYER.heartHeal);
    sfx.heart();
    game.sparkle(this.cx, this.cy);
  }
  draw(ctx, game) {
    if (!this.hidden(game)) drawAt(ctx, game.sprites.heart, this.x, this.y, game.cam);
  }
}

// Equipment: the needle sword. Picking it up turns the ear spin into a stab
// and unlocks the downthrust.
export class NeedlePickup extends Pickup {
  constructor(tx, ty) {
    super(tx * TILE + 2, ty * TILE + 3, 12, 11);
    this.baseY = this.y;
  }
  update(game) {
    this.y = this.baseY + Math.round(Math.sin(game.frame * 0.06) * 2);
    if (game.frame % 40 === 0) game.sparkle(this.x + 11, this.y + 1);
  }
  collect(game) {
    this.dead = true;
    game.sparkle(this.cx, this.cy);
    game.giveWeapon('needle', ['YOU FOUND THE NEEDLE SWORD!', 'DMG 15   DOWN IN AIR: DOWNTHRUST']);
  }
  draw(ctx, game) {
    drawAt(ctx, game.sprites.needle, this.x, this.y, game.cam);
  }
}

// Any backpack item (see items.js) lying in the world. Goes into the bag on touch.
export class ItemPickup extends Pickup {
  constructor(itemId, tx = 0, ty = 0) {
    super(tx * TILE + 4, ty * TILE + 6, 8, 10);
    this.itemId = itemId;
    this.fullCooldown = 0;
  }
  update(game) {
    if (this.fullCooldown > 0) this.fullCooldown--;
    if (this.dropped) this.updateDrop(game);
  }
  collect(game) {
    const def = ITEMS[this.itemId];
    if (def.weapon) {
      if (game.giveWeapon(def.weapon)) {
        this.dead = true;
        game.sparkle(this.cx, this.cy);
      }
      return;
    }
    if (game.inventory.add(this.itemId)) {
      this.dead = true;
      sfx.cheese();
      game.sparkle(this.cx, this.cy);
    } else if (this.fullCooldown === 0) {
      game.say('BAG FULL');
      this.fullCooldown = 90;
    }
  }
  draw(ctx, game) {
    if (!this.hidden(game)) drawAt(ctx, game.sprites[ITEMS[this.itemId].sprite], this.x, this.y, game.cam);
  }
}

// ---------------------------------------------------------------- spells

// Squeak wave: a ring of sound that flies forward and hurts the first enemy it hits
export class SqueakWave extends Entity {
  constructor(x, y, dir) {
    super(x, y, 8, 10);
    this.dir = dir;
    this.vx = dir * PLAYER.spellSpeed;
    this.life = 50;
  }
  update(game) {
    this.x += this.vx;
    if (--this.life <= 0) this.dead = true;
    if (game.level.isSolid(Math.floor(this.cx / TILE), Math.floor(this.cy / TILE))) {
      this.dead = true;
      game.sparkle(this.cx, this.cy);
      return;
    }
    for (const e of game.enemies) {
      if (!e.dead && overlap(this, e)) {
        e.hurt(game, PLAYER.spellDamage, this.dir);
        sfx.hit();
        this.dead = true;
        game.sparkle(this.cx, this.cy);
        return;
      }
    }
  }
  draw(ctx, game) {
    const ARC = [0, 1, 2, 2, 2, 2, 2, 2, 1, 0];
    const sx = Math.round(this.x - game.cam.x);
    const sy = Math.round(this.y - game.cam.y);
    const wobble = (game.frame >> 2) % 2;
    for (let a = 0; a < 2; a++) {
      ctx.fillStyle = a === 0 ? '#ffffff' : '#90e8ff';
      ARC.forEach((o, i) => {
        const x = this.dir > 0 ? a * 3 + o + wobble : 7 - (a * 3 + o + wobble);
        ctx.fillRect(sx + x, sy + i, 1, 1);
      });
    }
  }
}

// Fireball (learned from the wizard): flies `range` pixels, then burns out.
// Hits the first enemy it touches for `damage`.
export class Fireball extends Entity {
  constructor(x, y, dir, { damage = 20, range = 64, speed = 3.5 } = {}) {
    super(x, y, 8, 8);
    this.dir = dir;
    this.vx = dir * speed;
    this.damage = damage;
    this.left = range;
    this.t = 0;
  }
  burst(game) {
    this.dead = true;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      game.particles.push({
        x: this.cx, y: this.cy, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2 - 0.4,
        life: 14, color: i % 2 ? '#ffd040' : '#f05020', size: 2, grav: 0.04,
      });
    }
  }
  update(game) {
    this.t++;
    this.x += this.vx;
    this.left -= Math.abs(this.vx);
    if (this.t % 2 === 0) {
      game.particles.push({
        x: this.cx - this.dir * 3, y: this.cy + (Math.random() * 4 - 2), vx: -this.dir * 0.3, vy: -0.3,
        life: 10, color: Math.random() < 0.5 ? '#f07020' : '#c02010', size: 1, grav: -0.02,
      });
    }
    if (this.left <= 0 || game.level.isSolid(Math.floor(this.cx / TILE), Math.floor(this.cy / TILE))) {
      this.burst(game);
      return;
    }
    for (const e of game.enemies) {
      if (!e.dead && overlap(this, e)) {
        e.hurt(game, this.damage, this.dir);
        sfx.hit();
        this.burst(game);
        return;
      }
    }
  }
  draw(ctx, game) {
    const sx = Math.round(this.x - game.cam.x);
    const sy = Math.round(this.y - game.cam.y);
    const flick = (this.t >> 2) % 2;
    const back = this.dir > 0 ? 0 : 4; // flame tail trails behind
    ctx.fillStyle = '#c02010';
    ctx.fillRect(sx + 1, sy + 1, 6, 6);
    ctx.fillRect(sx + back, sy + 2 + flick, 4, 3);
    ctx.fillStyle = '#f07020';
    ctx.fillRect(sx + 2, sy + 2, 4, 4);
    ctx.fillStyle = '#ffd040';
    ctx.fillRect(sx + (this.dir > 0 ? 4 : 2), sy + 3, 2, 2);
    ctx.fillStyle = '#ffffe0';
    ctx.fillRect(sx + (this.dir > 0 ? 5 : 2), sy + 3, 1, 1);
  }
}

// Level exit. Locked (barred) while the level's boss is alive.
export class Door extends Entity {
  constructor(tx, ty) {
    super(tx * TILE + 4, (ty - 1) * TILE + 4, 8, 28);
    this.tx = tx;
    this.ty = ty;
    this.locked = false;
  }
  draw(ctx, game) {
    const x = this.tx * TILE;
    const y = (this.ty - 1) * TILE;
    drawAt(ctx, game.tileset.door, x, y, game.cam);
    if (this.locked) {
      ctx.fillStyle = '#303040';
      for (const bx of [3, 7, 11]) ctx.fillRect(Math.round(x + bx - game.cam.x), Math.round(y + 6 - game.cam.y), 2, 26);
      ctx.fillRect(Math.round(x + 2 - game.cam.x), Math.round(y + 16 - game.cam.y), 12, 2);
    }
  }
}
