// The hero: a mouse with big ears.
//   Arrows: move     H: jump (hold for higher)     N: attack
//   What N does depends on the weapon in hand (WEAPONS in items.js):
//   unarmed it's an ear spin that hits both sides; a stabbing weapon (needle,
//   stick) thrusts forward, and Down in the air becomes a downthrust.
//   Up / Down on a ladder climbs it; H jumps off.

import { Entity } from './entity.js';
import { PHYS, PLAYER, TILE } from './config.js';
import { WEAPONS } from './items.js';
import { sfx } from './audio.js';
import { flipH } from './gfx.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Player extends Entity {
  constructor(x, y) {
    super(x, y, 10, 13);
    this.maxHp = PLAYER.maxHp;
    this.hp = this.maxHp;
    this.maxMana = PLAYER.maxMana;
    this.mana = this.maxMana;
    this.healLeft = 0;    // health still to be restored by a potion
    this.manaLeft = 0;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.attack = 0;      // frames left in current attack
    this.attackLen = 0;
    this.attackType = null; // 'stab' (needle) or 'spin' (ears)
    this.cool = 0;
    this.invuln = 0;
    this.knock = 0;       // frames of knockback where input is ignored
    this.downthrust = false;
    this.walkT = 0;
    this.climbing = false; // on a ladder
    this.climbT = 0;
    this.bounced = false;  // launched by a jump pad: releasing H doesn't cut the rise
  }

  // Ladder under the point (px, py)?
  ladderAt(level, px, py) {
    return level.isLadder(Math.floor(px / TILE), Math.floor(py / TILE));
  }

  // Launch upwards (jump pads)
  bounce(vy) {
    this.vy = vy;
    this.bounced = true;
    this.climbing = false;
    this.onGround = false;
  }

  // Climbing a ladder: no gravity, Up / Down move, H jumps off.
  // Returns true while climbing (the normal movement is skipped).
  updateLadder(game) {
    const inp = game.input;
    const L = game.level;
    const up = inp.held('up');
    const down = inp.held('down');
    const feet = this.y + this.h;

    if (!this.climbing) {
      const onLadder = this.ladderAt(L, this.cx, this.cy) || this.ladderAt(L, this.cx, feet - 1);
      const ladderBelow = this.onGround && this.ladderAt(L, this.cx, feet + 1);
      if ((up && onLadder && this.knock === 0) || (down && ladderBelow)) {
        this.climbing = true;
        if (down && ladderBelow) this.y += 2; // step down into the ladder
      } else {
        return false;
      }
    }

    // snap to the middle of the ladder column
    const col = Math.floor(this.cx / TILE);
    this.x = col * TILE + (TILE - this.w) / 2;
    this.vx = 0;
    this.attack = 0;
    this.vy = (down ? 1 : 0) * 1.3 - (up ? 1 : 0) * 1.3;
    if (this.vy) this.climbT++;

    if (game.input.pressed('jump')) {
      // jump off sideways (or straight up)
      const dir = (inp.held('right') ? 1 : 0) - (inp.held('left') ? 1 : 0);
      this.climbing = false;
      this.vy = PHYS.jumpVel * 0.85;
      this.vx = dir * PHYS.maxWalk;
      if (dir) this.facing = dir;
      sfx.jump();
      return false;
    }

    this.dropThrough = true;
    this.move(L);
    this.dropThrough = false;
    const feetNow = this.y + this.h;
    if (!this.ladderAt(L, this.cx, feetNow - 1)) {
      if (this.vy < 0) {
        // climbed out at the top: stand on the ladder's top tile
        this.y = Math.round(feetNow / TILE) * TILE - this.h;
        this.onGround = true;
      } else if (this.vy > 0 && L.isFloor(Math.floor(this.cx / TILE), Math.floor((feetNow - 1) / TILE))) {
        // climbed down onto a floor (one-way branches included): stand on it
        this.y = Math.floor((feetNow - 1) / TILE) * TILE - this.h;
        this.onGround = true;
      }
      this.climbing = false;
      this.vy = 0;
    } else if (this.onGround && down) {
      this.climbing = false; // reached the floor at the bottom
    }
    if (this.invuln > 0) this.invuln--;
    return true;
  }

  update(game) {
    const inp = game.input;
    const P = PHYS;
    const dir = (inp.held('right') ? 1 : 0) - (inp.held('left') ? 1 : 0);
    const attacking = this.attack > 0;
    if (this.updateLadder(game)) return;

    // --- horizontal movement ---
    if (this.knock > 0) {
      this.knock--;
    } else if (dir !== 0 && !(attacking && this.onGround && this.attackType === 'stab')) {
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
    if (this.vy >= 0) this.bounced = false;
    if (!inp.held('jump') && this.vy < P.jumpCut && !this.bounced) this.vy = P.jumpCut;
    this.vy = Math.min(this.vy + P.gravity, P.maxFall);

    // --- attack: depends on the weapon in hand ---
    const weapon = WEAPONS[game.weapon] || WEAPONS.ears;
    if (this.cool > 0) this.cool--;
    if (this.attack > 0) {
      this.attack--;
      if (this.attack === 0) this.cool = PLAYER.attackCooldown;
    } else if (inp.pressed('action') && this.cool === 0) {
      this.weapon = weapon;
      if (weapon.attack === 'stab') {
        this.attackType = 'stab';
        this.attackLen = PLAYER.attackFrames;
        sfx.stab();
      } else {
        this.attackType = 'spin';
        this.attackLen = PLAYER.spinFrames;
        sfx.spin();
      }
      this.attack = this.attackLen;
    }

    if (inp.pressed('magic')) game.castSpell();

    // health / mana: potions work over time, mana slowly regenerates
    if (this.healLeft > 0) {
      const k = Math.min(this.healLeft, PLAYER.potionRate);
      this.hp = Math.min(this.maxHp, this.hp + k);
      this.healLeft = this.hp >= this.maxHp ? 0 : this.healLeft - k;
    }
    if (this.manaLeft > 0) {
      const k = Math.min(this.manaLeft, PLAYER.potionRate);
      this.mana = Math.min(this.maxMana, this.mana + k);
      this.manaLeft = this.mana >= this.maxMana ? 0 : this.manaLeft - k;
    }
    this.mana = Math.min(this.maxMana, this.mana + PLAYER.manaRegen / 60);

    this.move(game.level);
    if (this.headTile) game.bumpTile(this.headTile.tx, this.headTile.ty);

    this.downthrust = weapon.attack === 'stab' && !this.onGround && inp.held('down') && this.attack === 0;
    if (this.invuln > 0) this.invuln--;
    this.walkT = this.onGround ? this.walkT + Math.abs(this.vx) : 0;
  }

  attackProgress() {
    return this.attackLen - this.attack; // 0 .. attackLen-1
  }

  // Hitbox of the current attack (stab or ear spin), or null when not dangerous
  attackBox() {
    if (this.attack <= 0) return null;
    const t = this.attackProgress();
    if (this.attackType === 'spin') {
      if (t < PLAYER.spinActive[0] || t > PLAYER.spinActive[1]) return null;
      const r = PLAYER.spinReach;
      return { x: this.x - r, y: this.y - 3, w: this.w + r * 2, h: 10 }; // ears, both sides
    }
    if (t < PLAYER.attackActive[0] || t > PLAYER.attackActive[1]) return null;
    const y = this.y + this.h - 16 + 11;
    return this.facing > 0
      ? { x: this.x + this.w, y, w: this.weapon.reach, h: 3 }
      : { x: this.x - this.weapon.reach, y, w: this.weapon.reach, h: 3 };
  }

  // Hitbox of the downthrust needle, or null
  downBox() {
    if (!this.downthrust || this.vy <= 0) return null;
    return { x: this.x + 2, y: this.y + this.h, w: 6, h: 9 };
  }

  frameName() {
    if (this.climbing) return 'climb';
    if (this.attack > 0) return this.onGround ? 'attack' : 'attackAir';
    if (this.downthrust) return 'down';
    if (!this.onGround) return 'jump';
    if (Math.abs(this.vx) > 0.15) return Math.floor(this.walkT / 7) % 2 ? 'walk2' : 'walk1';
    return 'stand';
  }

  draw(ctx, game, forceFrame = null) {
    if (this.invuln > 0 && (this.invuln >> 2) % 2 === 0 && !forceFrame) return; // blink
    const cam = game.cam;
    const sx = Math.round(this.x - 3 - cam.x);
    const sy = Math.round(this.y + this.h - 16 - cam.y);

    if (this.attack > 0 && this.attackType === 'spin' && !forceFrame) {
      // spin: right -> front -> left -> front ...
      const t = this.attackProgress();
      const view = ['r', 'front', 'l', 'front'][Math.floor(t / 3) % 4];
      const body = this.onGround ? 'stand' : 'jump';
      ctx.drawImage(view === 'front' ? game.sprites.mouseFront : game.sprites.mouse[body][view], sx, sy);
      if (t >= PLAYER.spinActive[0] && t <= PLAYER.spinActive[1]) {
        // swoosh lines where the ears sweep
        ctx.fillStyle = '#ffffff';
        const r = PLAYER.spinReach;
        const lead = Math.floor(t / 3) % 2;
        for (let i = 0; i < r; i += 2) {
          ctx.fillRect(sx + 3 - r + i, sy + 1 + ((i >> 1) + lead) % 2 * 3, 1, 1);
          ctx.fillRect(sx + 13 + i, sy + 1 + ((i >> 1) + lead + 1) % 2 * 3, 1, 1);
        }
      }
      return;
    }

    const frame = forceFrame || this.frameName();
    if (frame === 'climb') {
      // seen from behind, swaying as it climbs
      const sway = (this.climbT >> 3) % 2;
      const back = game.sprites.mouseBack;
      ctx.drawImage(sway ? (game.sprites.mouseBackFlip ||= flipH(back)) : back, sx, sy);
      return;
    }
    ctx.drawImage(game.sprites.mouse[frame][this.facing > 0 ? 'r' : 'l'], sx, sy);

    if (this.attack > 0 && !forceFrame) {
      const t = this.attackProgress();
      const full = this.weapon.reach - 3;
      const len = t < PLAYER.attackActive[0] ? 4 : t <= PLAYER.attackActive[1] ? full : Math.round(full / 2);
      const nx = this.facing > 0 ? sx + 16 : sx - len;
      ctx.fillStyle = this.weapon.color;
      ctx.fillRect(nx, sy + 12, len, 1);
      ctx.fillStyle = this.weapon.shade;
      ctx.fillRect(nx, sy + 13, len, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this.facing > 0 ? nx + len - 1 : nx, sy + 12, 1, 1);
    }
    if (this.downthrust && !forceFrame) {
      const w = WEAPONS[game.weapon];
      ctx.fillStyle = w.color;
      ctx.fillRect(sx + 7, sy + 15, 1, 9);
      ctx.fillStyle = w.shade;
      ctx.fillRect(sx + 8, sy + 15, 1, 8);
    }
  }
}
