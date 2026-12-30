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

export class Cheese extends Entity {
  constructor(tx, ty) {
    super(tx * TILE + 2, ty * TILE + 4, 12, 9);
    this.baseY = this.y;
  }
  update(game) {
    this.y = this.baseY + Math.round(Math.sin((game.frame + this.x) * 0.08) * 1.5);
  }
  collect(game) {
    this.dead = true;
    game.addCheese(1);
    sfx.cheese();
    game.sparkle(this.cx, this.cy);
  }
  draw(ctx, game) {
    drawAt(ctx, game.sprites.cheese, this.x, this.y, game.cam);
  }
}

// Cheese that pops out of a ? block and is collected automatically
export class PopCheese extends Entity {
  constructor(tx, ty) {
    super(tx * TILE + 2, ty * TILE - 10, 12, 9);
    this.vy = -4;
    this.life = 26;
    this.noTouch = true;
  }
  update(game) {
    this.vy += 0.3;
    this.y += this.vy;
    if (--this.life <= 0) {
      this.dead = true;
      game.sparkle(this.cx, this.cy);
    }
  }
  draw(ctx, game) {
    drawAt(ctx, game.sprites.cheese, this.x, this.y, game.cam);
  }
}

export class HeartItem extends Entity {
  constructor(tx, ty, fromBlock = false) {
    super(tx * TILE + 4, ty * TILE + (fromBlock ? -8 : 8), 8, 7);
    this.vy = fromBlock ? -3 : 0;
    this.grav = true;
  }
  update(game) {
    this.vy = Math.min(this.vy + 0.2, 3);
    this.move(game.level);
    if (this.y > game.level.pixelH) this.dead = true;
  }
  collect(game) {
    this.dead = true;
    game.player.hp = Math.min(PLAYER.maxHp, game.player.hp + 1);
    sfx.heart();
    game.sparkle(this.cx, this.cy);
  }
  draw(ctx, game) {
    drawAt(ctx, game.sprites.heart, this.x, this.y, game.cam);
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
