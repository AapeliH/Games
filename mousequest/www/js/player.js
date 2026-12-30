// The hero: a mouse with big ears and a sewing-needle sword.
//   Arrows: move     H: jump (hold for higher)     N: needle stab
//   Down while in the air: downthrust (bounce on enemies, smash bricks)

import { Entity } from './entity.js';
import { PHYS, PLAYER } from './config.js';
import { sfx } from './audio.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Player extends Entity {
  constructor(x, y) {
    super(x, y, 10, 13);
    this.hp = PLAYER.maxHp;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.attack = 0;      // frames left in current stab
    this.cool = 0;
    this.invuln = 0;
    this.knock = 0;       // frames of knockback where input is ignored
    this.downthrust = false;
    this.walkT = 0;
  }

  update(game) {
    const inp = game.input;
    const P = PHYS;
    const dir = (inp.held('right') ? 1 : 0) - (inp.held('left') ? 1 : 0);
    const attacking = this.attack > 0;

    // --- horizontal movement ---
    if (this.knock > 0) {
      this.knock--;
    } else if (dir !== 0 && !(attacking && this.onGround)) {
      if (this.onGround && Math.sign(this.vx) === -dir) this.vx += dir * P.friction; // snappy turn
      this.vx += dir * (this.onGround ? P.walkAccel : P.airAccel);
      if (!attacking) this.facing = dir;
    } else if (this.onGround) {
      // friction (also plants your feet while stabbing on the ground, Zelda II style)
      this.vx = Math.abs(this.vx) <= P.friction ? 0 : this.vx - Math.sign(this.vx) * P.friction;
    }
    this.vx = clamp(this.vx, -P.maxWalk, P.maxWalk);

    // --- jumping ---
    this.jumpBuf = inp.pressed('jump') ? P.jumpBufferFrames : Math.max(0, this.jumpBuf - 1);
    this.coyote = this.onGround ? P.coyoteFrames : Math.max(0, this.coyote - 1);
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vy = P.jumpVel;
      this.jumpBuf = 0;
      this.coyote = 0;
      sfx.jump();
    }
    if (!inp.held('jump') && this.vy < P.jumpCut) this.vy = P.jumpCut;
    this.vy = Math.min(this.vy + P.gravity, P.maxFall);

    // --- needle stab ---
    if (this.cool > 0) this.cool--;
    if (this.attack > 0) {
      this.attack--;
      if (this.attack === 0) this.cool = PLAYER.attackCooldown;
    } else if (inp.pressed('action') && this.cool === 0) {
      this.attack = PLAYER.attackFrames;
      sfx.stab();
    }

    this.move(game.level);
    if (this.headTile) game.bumpTile(this.headTile.tx, this.headTile.ty);

    this.downthrust = !this.onGround && inp.held('down') && this.attack === 0;
    if (this.invuln > 0) this.invuln--;
    this.walkT = this.onGround ? this.walkT + Math.abs(this.vx) : 0;
  }

  attackProgress() {
    return PLAYER.attackFrames - this.attack; // 0 .. attackFrames-1
  }

  // Hitbox of the forward needle stab, or null when not dangerous
  stabBox() {
    if (this.attack <= 0) return null;
    const t = this.attackProgress();
    if (t < PLAYER.attackActive[0] || t > PLAYER.attackActive[1]) return null;
    const y = this.y + this.h - 16 + 11;
    return this.facing > 0
      ? { x: this.x + this.w, y, w: 15, h: 3 }
      : { x: this.x - 15, y, w: 15, h: 3 };
  }

  // Hitbox of the downthrust needle, or null
  downBox() {
    if (!this.downthrust || this.vy <= 0) return null;
    return { x: this.x + 2, y: this.y + this.h, w: 6, h: 9 };
  }

  frameName() {
    if (this.attack > 0) return this.onGround ? 'attack' : 'attackAir';
    if (this.downthrust) return 'down';
    if (!this.onGround) return 'jump';
    if (Math.abs(this.vx) > 0.15) return Math.floor(this.walkT / 7) % 2 ? 'walk2' : 'walk1';
    return 'stand';
  }

  draw(ctx, game, forceFrame = null) {
    if (this.invuln > 0 && (this.invuln >> 2) % 2 === 0 && !forceFrame) return; // blink
    const cam = game.cam;
    const frame = forceFrame || this.frameName();
    const spr = game.sprites.mouse[frame][this.facing > 0 ? 'r' : 'l'];
    const sx = Math.round(this.x - 3 - cam.x);
    const sy = Math.round(this.y + this.h - 16 - cam.y);
    ctx.drawImage(spr, sx, sy);

    if (this.attack > 0 && !forceFrame) {
      const t = this.attackProgress();
      const len = t < PLAYER.attackActive[0] ? 4 : t <= PLAYER.attackActive[1] ? 12 : 6;
      const nx = this.facing > 0 ? sx + 16 : sx - len;
      ctx.fillStyle = '#e8f0ff';
      ctx.fillRect(nx, sy + 12, len, 1);
      ctx.fillStyle = '#58687c';
      ctx.fillRect(nx, sy + 13, len, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this.facing > 0 ? nx + len - 1 : nx, sy + 12, 1, 1);
    }
    if (this.downthrust && !forceFrame) {
      ctx.fillStyle = '#e8f0ff';
      ctx.fillRect(sx + 7, sy + 15, 1, 9);
      ctx.fillStyle = '#58687c';
      ctx.fillRect(sx + 8, sy + 15, 1, 8);
    }
  }
}
