// Boss: Old Snapper, a big turtle with a stick (end of the cave, map char 'T').
//   walk    -> plods toward the mouse
//   windup  -> raises the stick (your cue to back off)
//   swing   -> stick sweeps forward, hurts a lot
//   recover -> catches its breath: the best moment to hit it
//   shell   -> after taking enough damage it hides and slides around the arena,
//              bouncing off walls. Can't be hurt in the shell.
// The first time it is beaten it drops the Turtle Stick and a pizza.

import { Enemy } from './entities.js';
import { TILE, PHYS } from './config.js';
import { canvas, flipH } from './gfx.js';
import { sfx } from './audio.js';

// ------------------------------------------------------------------ sprite (drawn in code)

const SW = 40;
const SH = 32;
const K = '#101018';
const SKIN = '#88c860';
const SHELL = '#4aa040';
const SHELL_DARK = '#2a7a30';
const SHELL_LIGHT = '#7ad060';
const BELLY = '#e8d080';
const WOOD = '#9a5a24';

function turtleFrame(pose) {
  const c = canvas(SW, SH);
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  const ellipse = (cx, cy, rx, ry, colorAt) => {
    const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        px(x, y, edge ? K : colorAt(x, y));
      }
    }
  };
  const line = (x0, y0, x1, y1, col, outline = true) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let pass = outline ? 0 : 1; pass < 2; pass++) {
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n);
        const y = Math.round(y0 + ((y1 - y0) * i) / n);
        if (pass === 0) px(x - 1, y - 1, K, 4, 4);
        else px(x, y, col, 2, 2);
      }
    }
  };
  const shellPattern = (x, y) =>
    (x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? SHELL_DARK : y < 10 ? SHELL_LIGHT : SHELL;

  if (pose === 'shell') {
    ellipse(18, 24, 13, 8, (x, y) => ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0 ? SHELL_DARK : y < 21 ? SHELL_LIGHT : SHELL));
    px(7, 27, BELLY, 23, 1);
    return c;
  }

  // legs
  const lift = pose === 'walk2' ? 2 : 0;
  for (const [lx, up] of [[9, lift], [19, 2 - lift]]) {
    const top = 24 + (pose === 'walk1' || pose === 'walk2' ? up : 1);
    px(lx - 1, top - 1, K, 7, SH - top + 1);
    px(lx, top, SKIN, 5, SH - top - 1);
  }
  // shell on the back, belly in front
  ellipse(13, 15, 10, 11, shellPattern);
  ellipse(20, 17, 6, 9, (x, y) => (y % 4 === 0 ? '#c8b060' : BELLY));
  // head with a red headband
  ellipse(25, 7, 6, 5, () => SKIN);
  px(20, 3, '#d83020', 10, 2);
  px(16, 4, '#d83020', 4, 1);
  px(15, 5, '#d83020', 3, 1);
  px(26, 5, '#ffffff', 3, 2);
  px(28, 6, K);
  px(26, 4, K, 3, 1); // angry brow
  px(27, 9, K, 4, 1);

  // arm + stick
  const poses = {
    walk1: { hand: [27, 18], tip: [35, 3] },
    walk2: { hand: [27, 18], tip: [35, 3] },
    windup: { hand: [22, 11], tip: [9, 0] },
    swing: { hand: [29, 16], tip: [39, 16] },
    recover: { hand: [27, 19], tip: [37, 28] },
  };
  const { hand, tip } = poses[pose];
  const tail = [hand[0] - (tip[0] - hand[0]) * 0.25, hand[1] - (tip[1] - hand[1]) * 0.25];
  line(Math.round(tail[0]), Math.round(tail[1]), tip[0], tip[1], WOOD);
  line(20, 14, hand[0], hand[1], SKIN);
  return c;
}

export function buildTurtleSprites() {
  const out = {};
  for (const pose of ['walk1', 'walk2', 'windup', 'swing', 'recover', 'shell']) {
    const r = turtleFrame(pose);
    out[pose] = { r, l: flipH(r) };
  }
  return out;
}

// ------------------------------------------------------------------ behaviour

const BODY_H = 26;
const SHELL_H = 16;

export class TurtleBoss extends Enemy {
  constructor(tx, ty) {
    super(tx * TILE - 5, (ty + 1) * TILE - BODY_H, 26, BODY_H);
    this.id = 'snapper';
    this.name = 'OLD SNAPPER';
    this.boss = true;
    this.hp = this.maxHp = 70;
    this.damage = 15;
    this.stompDamage = 10;
    this.score = 5000;
    this.knockback = false;
    this.hurtFrames = 24;
    this.drops = ['stick', 'pizza'];
    this.mode = 'walk';
    this.t = 0;
    this.dir = -1;
    this.sinceShell = 0; // damage taken since it last hid
    this.bounces = 0;
    this.introduced = false;
    this.home = { x: this.x, y: this.y };
  }

  get invulnerable() {
    return this.mode === 'shell';
  }

  get angry() {
    return this.hp <= this.maxHp / 2; // faster in the second half of the fight
  }

  setMode(mode) {
    if (mode === 'shell' && this.mode !== 'shell') {
      this.y += BODY_H - SHELL_H;
      this.h = SHELL_H;
    } else if (mode !== 'shell' && this.mode === 'shell') {
      this.y -= BODY_H - SHELL_H;
      this.h = BODY_H;
    }
    this.mode = mode;
    this.t = 0;
  }

  update(game) {
    if (!this.checkAwake(game)) return;
    if (!this.introduced) {
      this.introduced = true;
      game.bossIntro(this);
    }
    if (this.hurtTimer > 0) this.hurtTimer--;
    this.t++;
    const p = game.player;
    const dx = p.cx - this.cx;
    const speed = this.angry ? 1.4 : 1;

    switch (this.mode) {
      case 'walk':
        this.dir = dx >= 0 ? 1 : -1;
        this.vx = this.dir * 0.6 * speed;
        if (Math.abs(dx) < 46 && this.t > 20) {
          this.vx = 0;
          this.setMode('windup');
        } else if (this.t > 300) {
          this.hide(game);
        }
        break;
      case 'windup':
        this.vx = 0;
        if (this.t >= (this.angry ? 20 : 30)) {
          this.setMode('swing');
          sfx.stab();
        }
        break;
      case 'swing':
        if (this.t >= 14) this.setMode('recover');
        break;
      case 'recover':
        if (this.t >= (this.angry ? 26 : 40)) {
          if (this.sinceShell >= 30) this.hide(game);
          else this.setMode('walk');
        }
        break;
      case 'shell':
        this.vx = this.dir * 3 * speed;
        if (this.hitWall) {
          this.dir = -this.hitWall;
          this.bounces++;
          sfx.bump();
        }
        if (this.bounces >= 4 || this.t > 360) this.setMode('walk');
        break;
    }

    this.vy = Math.min(this.vy + PHYS.gravity, PHYS.maxFall);
    this.move(game.level);
    if (this.y > game.level.pixelH) {
      // fell out of the arena somehow: back to the start of the fight
      this.setMode('walk');
      this.x = this.home.x;
      this.y = this.home.y;
      this.vy = 0;
    }
  }

  hide(game) {
    this.sinceShell = 0;
    this.bounces = 0;
    this.dir = game.player.cx >= this.cx ? 1 : -1;
    this.setMode('shell');
    sfx.roar();
  }

  hurt(game, dmg, dir) {
    const landed = super.hurt(game, dmg, dir);
    if (landed) this.sinceShell += dmg;
    return landed;
  }

  // The stick swing hurts in front of the turtle
  attackBox() {
    if (this.mode !== 'swing' || this.t > 10) return null;
    return this.dir > 0
      ? { x: this.x + this.w - 2, y: this.y + 2, w: 18, h: 18 }
      : { x: this.x - 16, y: this.y + 2, w: 18, h: 18 };
  }

  draw(ctx, game) {
    if (this.hurtTimer > 0 && this.mode !== 'shell' && this.hurtTimer % 4 < 2) return;
    let pose = this.mode;
    if (pose === 'walk') pose = (game.frame >> 4) % 2 ? 'walk1' : 'walk2';
    const set = game.sprites.turtle[pose];
    const img = this.dir > 0 ? set.r : set.l;
    const ox = this.dir > 0 ? 3 : SW - 29;
    const sx = Math.round(this.x - ox - game.cam.x);
    const sy = Math.round(this.y + this.h - SH - game.cam.y);
    ctx.drawImage(img, sx, sy);
    if (this.mode === 'shell') {
      // speed lines behind the sliding shell
      ctx.fillStyle = '#ffffff';
      const back = this.dir > 0 ? sx - 2 : sx + SW - 4;
      for (let i = 0; i < 3; i++) ctx.fillRect(back - this.dir * ((game.frame + i * 3) % 8), sy + 20 + i * 3, 4, 1);
    }
  }
}
