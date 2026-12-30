// Enemies and pickups. To add a new enemy: extend Enemy, give it update() and
// draw(), then register its map character in Game.spawn() (game.js).

import { Entity } from './entity.js';
import { TILE, PHYS, PLAYER } from './config.js';
import { sfx } from './audio.js';

const drawAt = (ctx, img, wx, wy, cam) => ctx.drawImage(img, Math.round(wx - cam.x), Math.round(wy - cam.y));

// ---------------------------------------------------------------- enemies

export class Enemy extends Entity {
  constructor(x, y, w, h) {
    super(x, y, w, h);
    this.hp = 1;
    this.score = 100;
    this.stompable = true;
    this.hurtTimer = 0;
    this.awake = false;
    this.loot = null; // loot table name, see loot.js
  }

  hurt(game, dmg, dir) {
    if (this.hurtTimer > 0 || this.dead) return;
    this.hp -= dmg;
    this.hurtTimer = 14;
    this.vx = dir * 1.5;
    if (this.hp <= 0) {
      this.dead = true;
      game.poof(this.cx, this.cy);
      game.addScore(this.score, this.cx, this.y);
      game.dropLoot(this);
    }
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
    game.player.hp = Math.min(PLAYER.maxHp, game.player.hp + 1);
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
    game.weapon = 'needle';
    sfx.item();
    game.sparkle(this.cx, this.cy);
    game.showBanner(['YOU FOUND THE NEEDLE SWORD!', 'N: STAB   DOWN IN AIR: DOWNTHRUST'], 240);
  }
  draw(ctx, game) {
    drawAt(ctx, game.sprites.needle, this.x, this.y, game.cam);
  }
}

// Level exit
export class Door extends Entity {
  constructor(tx, ty) {
    super(tx * TILE + 4, (ty - 1) * TILE + 4, 8, 28);
    this.tx = tx;
    this.ty = ty;
  }
  draw(ctx, game) {
    drawAt(ctx, game.tileset.door, this.tx * TILE, (this.ty - 1) * TILE, game.cam);
  }
}
