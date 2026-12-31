// Boss: Grubsnout, a giant anteater (end of the Hilltops, map char 'A').
// Drawn after the sketches: walks upright with its arms out and its long snout
// hanging down (first sketch), drops to all fours with its huge bushy tail to
// use its tongue (second sketch).
//   walk   -> waddles toward the mouse on its hind legs
//   sniff  -> drops to all fours and sniffs (your cue: get ready to jump)
//   tongue -> the tongue shoots out along the ground; jump over it
//   tired  -> stays down, panting: the best moment to hit it
//   rear   -> raises its arms high
//   slam   -> slams the ground: shockwaves roll out both ways; jump over them
//   rest   -> catches its breath standing up: another chance to hit it
// At half health it gets angry: faster, longer tongue, more shockwaves.
// The first time it is beaten it drops a purple flask (+10 max mana) and a mana potion.

import { Enemy } from './entities.js';
import { TILE, PHYS } from './config.js';
import { canvas, flipH } from './gfx.js';
import { sfx } from './audio.js';

// ------------------------------------------------------------------ sprites (drawn in code)

const SW = 60;          // sprite width (all frames)
const SIDE_H = 32;      // on all fours
const STAND_H = 44;     // standing up
const K = '#101018';
const FUR = '#a07c58';
const FUR_DARK = '#6e5036';
const FUR_LIGHT = '#c8a47c';
const BELLY = '#d8c098';
const STRIPE = '#2a1c14';
const STRIPE_EDGE = '#f0e8d8';
const CLAW = '#f0ead8';
const TONGUE = '#ff7090';

function painter(c) {
  const ctx = c.getContext('2d');
  const px = (x, y, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  // filled ellipse with a 1px dark outline; colorAt(x, y) picks the fill
  const ellipse = (cx, cy, rx, ry, colorAt) => {
    const inside = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        px(x, y, edge ? K : typeof colorAt === 'function' ? colorAt(x, y) : colorAt);
      }
    }
  };
  // thick tapering stroke from (x0,y0) width w0 to (x1,y1) width w1, outlined
  const limb = (x0, y0, x1, y1, w0, w1, col) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const r = (w0 + (w1 - w0) * t) / 2;
        if (pass === 0) px(x - r - 1, y - r - 1, K, Math.round(r * 2 + 2), Math.round(r * 2 + 2));
        else px(x - r, y - r, col, Math.round(r * 2), Math.round(r * 2));
      }
    }
  };
  return { px, ellipse, limb };
}

const tailFur = (x, y) => ((x * 2 + y) % 5 === 0 ? FUR_LIGHT : (x + y * 3) % 7 === 0 ? FUR : FUR_DARK);

// Side view, facing right, down on all fours (the second sketch): sniff / tongue
function sideFrame(pose) {
  const c = canvas(SW, SIDE_H);
  const { px, ellipse, limb } = painter(c);
  const snoutDown = pose === 'sniff' ? 2 : 0;

  // the huge bushy tail, drooping behind
  ellipse(13, 17, 13, 9, tailFur);
  for (let i = 0; i < 5; i++) px(3 + i * 4, 24 + (i % 2), FUR_DARK, 2, 2); // shaggy fringe

  // legs: drawn before the body so they come out from under it (far legs darker)
  const farX = [26, 44];
  const nearX = [21, 39];
  for (const x of farX) limb(x, 20, x, 27, 4, 4, FUR_DARK);
  for (const x of nearX) limb(x, 20, x, 27, 5, 4, FUR);

  // body
  ellipse(31, 16, 14, 10, (x, y) => (y > 21 ? BELLY : y < 10 ? FUR_LIGHT : FUR));
  // shoulder stripe: dark band with a pale edge
  for (let i = 0; i < 12; i++) {
    px(36 + i * 0.5, 8 + i, STRIPE, 3, 1);
    px(39 + i * 0.5, 8 + i, STRIPE_EDGE, 1, 1);
  }

  // big round paws with claws
  for (const x of farX) ellipse(x + 1, 29, 3.5, 2, FUR_DARK);
  for (const x of nearX) {
    ellipse(x + 1, 29, 4.5, 2.5, FUR);
    px(x + 5, 30, CLAW, 1, 1);
    px(x + 5, 28, CLAW, 1, 1);
  }

  // head and the long snout, angled down to the ground
  ellipse(48, 11, 6, 5, FUR_LIGHT);
  limb(51, 13, 58, 26 + snoutDown, 5, 2, FUR_LIGHT);
  px(57, 26 + snoutDown, K, 3, 2); // nose tip
  if (pose === 'tongue') px(58, 28 + snoutDown, TONGUE, 2, 2);
  // little round ear
  ellipse(45, 6, 2, 2, FUR);
  // big eye with an angry brow
  px(48, 9, '#ffffff', 4, 4);
  px(50, 10, K, 2, 3);
  px(47, 7, K, 3, 1);
  px(50, 8, K, 2, 1);
  return c;
}

// Front view, standing on its hind legs (the first sketch). In the right-facing
// frames the tail sticks out on the left (behind) and the snout leans right.
//   walk1 / walk2: waddling, arms out to the sides   rear: arms up   slam: arms down
function standFrame(pose) {
  const c = canvas(SW, STAND_H);
  const { px, ellipse, limb } = painter(c);
  const up = pose === 'rear';
  const walking = pose === 'walk1' || pose === 'walk2';
  const sway = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;

  // bushy tail behind, sticking out to one side
  ellipse(14, 30, 12, 8, tailFur);

  // legs and big feet (one foot lifts as it waddles)
  const liftL = sway < 0 ? 2 : 0;
  const liftR = sway > 0 ? 2 : 0;
  limb(25, 32, 24, 39 - liftL, 6, 6, FUR);
  limb(35, 32, 36, 39 - liftR, 6, 6, FUR);
  ellipse(22, 41 - liftL, 5.5, 2.5, FUR);
  ellipse(38, 41 - liftR, 5.5, 2.5, FUR);
  px(17, 42 - liftL, CLAW, 2, 1);
  px(42, 42 - liftR, CLAW, 2, 1);

  // round body with a pale belly
  ellipse(30, 26, 10, 10, (x, y) => (Math.abs(x - 30) < 6 && y > 21 ? BELLY : FUR));

  // arms out to the sides with big round fists (raised when rearing up,
  // down when slamming, swinging a little while walking)
  const hands = up ? [[7, 12], [53, 12]] : walking ? [[8, 24 + sway * 2], [52, 24 - sway * 2]] : [[13, 38], [47, 38]];
  limb(23, 20, hands[0][0] + 2, hands[0][1], 6, 5, FUR);
  limb(37, 20, hands[1][0] - 2, hands[1][1], 6, 5, FUR);
  for (const [hx, hy] of hands) {
    ellipse(hx, hy, 4, 4, FUR_LIGHT);
    const cy = up ? -5 : walking ? 2 : 3;
    px(hx - 2, hy + cy, CLAW, 1, 2);
    px(hx + 1, hy + cy, CLAW, 1, 2);
  }

  // head with two round ears and angry eyes (turned a bit toward where it walks)
  const hx = walking ? 31 : 30;
  ellipse(hx - 6, 4, 2.5, 2.5, FUR);
  ellipse(hx + 6, 4, 2.5, 2.5, FUR);
  ellipse(hx, 10, 7, 6, FUR_LIGHT);
  // long snout hanging down over the belly, tip swinging forward when walking
  const tipX = walking ? hx + 3 : hx;
  limb(hx, 16, tipX, 29, 5, 2.5, FUR_LIGHT);
  px(tipX - 1, 29, K, 3, 2);
  // big eyes with angry brows slanting down to the middle
  const ex = hx - 30;
  px(25 + ex, 9, K, 5, 5); px(26 + ex, 10, '#ffffff', 3, 3); px(27 + ex + (walking ? 1 : 0), 11, K, 2, 2);
  px(31 + ex, 9, K, 5, 5); px(32 + ex, 10, '#ffffff', 3, 3); px(32 + ex + (walking ? 1 : 0), 11, K, 2, 2);
  px(24 + ex, 7, K, 2, 1); px(26 + ex, 8, K, 3, 1);
  px(35 + ex, 7, K, 2, 1); px(32 + ex, 8, K, 3, 1);
  if (pose === 'slam') px(tipX - 1, 31, TONGUE, 2, 2);
  return c;
}

export function buildAnteaterSprites() {
  const out = {};
  for (const pose of ['sniff', 'tongue']) {
    const r = sideFrame(pose);
    out[pose] = { r, l: flipH(r) };
  }
  for (const pose of ['walk1', 'walk2', 'rear', 'slam']) {
    const r = standFrame(pose);
    out[pose] = { r, l: flipH(r) };
  }
  return out;
}

// ------------------------------------------------------------------ shockwave

class Shockwave {
  constructor(x, bottom, dir, speed) {
    this.x = x;
    this.w = 10;
    this.h = 10;
    this.y = bottom - this.h;
    this.dir = dir;
    this.vx = dir * speed;
    this.left = 15 * TILE;
    this.dead = false;
  }
  update(level) {
    this.x += this.vx;
    this.left -= Math.abs(this.vx);
    const front = this.dir > 0 ? this.x + this.w : this.x;
    const tx = Math.floor(front / TILE);
    const ty = Math.floor((this.y + this.h - 1) / TILE);
    if (this.left <= 0 || level.isSolid(tx, ty) || !level.isFloor(tx, ty + 1)) this.dead = true;
  }
  draw(ctx, cam, frame) {
    const sx = Math.round(this.x - cam.x);
    const sy = Math.round(this.y - cam.y);
    const hop = (frame >> 2) % 2;
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(sx + 1, sy + 4 - hop, 8, 6 + hop);
    ctx.fillStyle = '#c8a070';
    ctx.fillRect(sx + 2, sy + 2 - hop, 6, 3);
    ctx.fillStyle = '#f0e0c0';
    ctx.fillRect(sx + (this.dir > 0 ? 6 : 2), sy + 1 - hop, 2, 2);
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(sx - this.dir * 3 + 3, sy + 8, 4, 2); // dust trail
  }
}

// ------------------------------------------------------------------ behaviour

const SIDE = { w: 36, h: 22, ox: 16 };  // hitbox on all fours (ox: hitbox left edge in the right-facing sprite)
const STAND = { w: 20, h: 38, ox: 20 }; // hitbox standing up
const DOWN_MODES = new Set(['sniff', 'tongue', 'tired']); // on all fours

export class AnteaterBoss extends Enemy {
  // opts lets a level use a tougher version: { id, name, hp, drops }
  constructor(tx, ty, opts = {}) {
    super(tx * TILE - 2, (ty + 1) * TILE - STAND.h, STAND.w, STAND.h);
    this.id = opts.id || 'grubsnout';
    this.name = opts.name || 'GRUBSNOUT THE ANTEATER';
    this.boss = true;
    this.hp = this.maxHp = opts.hp || 100;
    this.damage = 15;       // body contact and tongue
    this.waveDamage = 10;
    this.stompDamage = 10;
    this.score = 8000;
    this.knockback = false;
    this.hurtFrames = 24;
    this.drops = opts.drops !== undefined ? opts.drops : ['manaFlask', 'manaPotion'];
    this.mode = 'walk';
    this.t = 0;
    this.dir = -1;
    this.attacks = 0;       // tongue attacks since the last slam
    this.tongueLen = 0;
    this.waves = [];
    this.introduced = false;
    this.home = { x: this.x, y: this.y };
  }

  get angry() {
    return this.hp <= this.maxHp / 2;
  }

  get standing() {
    return !DOWN_MODES.has(this.mode);
  }

  // Switch pose, keeping the feet on the ground and the body centred
  setMode(mode) {
    const box = DOWN_MODES.has(mode) ? SIDE : STAND;
    if (box.w !== this.w || box.h !== this.h) {
      const cx = this.cx;
      const bottom = this.y + this.h;
      this.w = box.w;
      this.h = box.h;
      this.x = cx - this.w / 2;
      this.y = bottom - this.h;
      this.unstick();
    }
    this.mode = mode;
    this.t = 0;
  }

  // After growing wider, step out of any wall it now overlaps
  unstick() {
    const L = this.level;
    if (!L) return;
    const ty = Math.floor((this.y + this.h / 2) / TILE);
    for (let i = 0; i < 3; i++) {
      if (L.isSolid(Math.floor(this.x / TILE), ty)) this.x = (Math.floor(this.x / TILE) + 1) * TILE;
      else if (L.isSolid(Math.floor((this.x + this.w - 0.01) / TILE), ty)) this.x = Math.floor((this.x + this.w) / TILE) * TILE - this.w;
    }
  }

  update(game) {
    this.level = game.level;
    // shockwaves keep rolling even while the boss does something else
    for (const w of this.waves) w.update(game.level);
    this.waves = this.waves.filter((w) => !w.dead);

    if (!this.checkAwake(game)) return;
    if (!this.introduced) {
      this.introduced = true;
      game.bossIntro(this);
    }
    if (this.hurtTimer > 0) this.hurtTimer--;
    this.t++;
    const p = game.player;
    const dx = p.cx - this.cx;
    const fast = this.angry ? 1.4 : 1;
    const maxTongue = this.angry ? 6 * TILE : 5 * TILE;

    switch (this.mode) {
      case 'walk':
        this.dir = dx >= 0 ? 1 : -1;
        this.vx = this.dir * 0.55 * fast;
        if (this.t > 30 && Math.abs(dx) < maxTongue) {
          this.vx = 0;
          if (this.attacks >= (this.angry ? 1 : 2)) this.setMode('rear');
          else this.setMode('sniff');
        } else if (this.t > 260) {
          this.vx = 0;
          this.setMode('rear'); // the mouse keeps away: shockwaves reach far
        }
        break;
      case 'sniff':
        this.vx = 0;
        if (this.t % 10 === 1) sfx.bump();
        if (this.t >= (this.angry ? 22 : 34)) {
          this.setMode('tongue');
          this.tongueLen = 0;
          sfx.stab();
        }
        break;
      case 'tongue':
        // shoot out, hold, pull back
        if (this.t <= 10) this.tongueLen = (maxTongue * this.t) / 10;
        else if (this.t > 18) this.tongueLen = Math.max(0, maxTongue * (1 - (this.t - 18) / 12));
        if (this.t >= 30) {
          this.attacks++;
          this.setMode('tired');
        }
        break;
      case 'rear':
        this.vx = 0;
        if (this.t === 1) sfx.roar();
        if (this.t >= (this.angry ? 30 : 44)) {
          this.setMode('slam');
          this.slam(game);
        }
        break;
      case 'slam':
        if (this.angry && this.t === 26) this.slam(game); // a second slam when angry
        if (this.t >= (this.angry ? 50 : 30)) {
          this.attacks = 0;
          this.setMode('rest');
        }
        break;
      case 'tired': // down on all fours after the tongue
      case 'rest': // standing after the slam
        this.vx = 0;
        if (this.t >= (this.angry ? 34 : 50)) this.setMode('walk');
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

  slam(game) {
    const bottom = this.y + this.h;
    const speed = this.angry ? 2.6 : 2.1;
    this.waves.push(new Shockwave(this.x - 10, bottom, -1, speed));
    this.waves.push(new Shockwave(this.x + this.w, bottom, 1, speed));
    sfx.brick();
    game.input.rumble(0.3, 120);
    for (let i = 0; i < 8; i++) {
      game.particles.push({
        x: this.cx + (i - 3.5) * 4, y: bottom - 2, vx: (i - 3.5) * 0.4, vy: -1.5 - Math.random(),
        life: 20, color: i % 2 ? '#c8a070' : '#7a5a3a', size: 2, grav: 0.12,
      });
    }
  }

  // Where the snout tip is (the tongue starts here)
  snoutTip() {
    const x = this.dir > 0 ? this.x + this.w + 6 : this.x - 6;
    return { x, y: this.y + this.h - 4 };
  }

  // Hitboxes that hurt the mouse: the tongue and any rolling shockwaves
  attackBox() {
    const boxes = this.waves.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h, damage: this.waveDamage }));
    if (this.mode === 'tongue' && this.tongueLen > 4) {
      const tip = this.snoutTip();
      const len = this.tongueLen;
      boxes.push({ x: this.dir > 0 ? tip.x : tip.x - len, y: tip.y - 3, w: len, h: 4, damage: this.damage });
    }
    return boxes;
  }

  draw(ctx, game) {
    const cam = game.cam;
    for (const w of this.waves) w.draw(ctx, cam, game.frame);
    if (this.hurtTimer > 0 && this.hurtTimer % 4 < 2) return;

    let pose = this.mode;
    if (pose === 'walk') pose = (game.frame >> 3) % 2 ? 'walk1' : 'walk2';
    if (pose === 'tired') pose = 'sniff';
    if (pose === 'rest') pose = 'slam';
    const set = game.sprites.anteater[pose];
    const img = this.dir > 0 ? set.r : set.l;
    const box = this.standing ? STAND : SIDE;
    const ox = this.dir > 0 ? box.ox : SW - box.ox - box.w;
    const shake = this.mode === 'rear' && this.t > 20 ? (game.frame % 2) : 0;
    const sx = Math.round(this.x - ox - cam.x) + shake;
    const sy = Math.round(this.y + this.h - img.height - cam.y);
    ctx.drawImage(img, sx, sy);

    if ((this.mode === 'tired' || this.mode === 'rest') && (game.frame >> 4) % 2) {
      // panting puffs over its head
      ctx.fillStyle = '#ffffff';
      const hx = this.mode === 'rest' ? sx + 30 + this.dir * 8 : this.dir > 0 ? sx + 48 : sx + 8;
      ctx.fillRect(hx, sy - 4, 2, 2);
      ctx.fillRect(hx + 3 * this.dir, sy - 7, 2, 2);
    }

    if (this.mode === 'tongue' && this.tongueLen > 0) {
      const tip = this.snoutTip();
      const x0 = Math.round((this.dir > 0 ? tip.x : tip.x - this.tongueLen) - cam.x);
      const y0 = Math.round(tip.y - 2 - cam.y);
      const len = Math.round(this.tongueLen);
      ctx.fillStyle = K;
      ctx.fillRect(x0, y0 - 1, len, 4);
      ctx.fillStyle = TONGUE;
      ctx.fillRect(x0, y0, len, 2);
      ctx.fillStyle = '#ffb0c0';
      ctx.fillRect(this.dir > 0 ? x0 + len - 3 : x0, y0, 3, 1);
    }
  }
}

// ------------------------------------------------------------------ the chase (level 4)

// Grubsnout climbing the big tree after the mouse. It rises at a steady pace
// (a little faster over time); if it reaches the mouse, the mouse is caught.
// When the mouse is close above, it flicks its tongue straight up.
// It never falls far behind: it stays within ~1.3 screens of the mouse.
export class ClimbingAnteater {
  constructor(cx, y) {
    this.w = 24;
    this.h = 40;
    this.x = cx - this.w / 2;
    this.y = y;
    this.t = 0;
    this.speed = 0.4;
    this.tongue = 0;       // frames left of an upward tongue flick
    this.tongueCool = 90;
    this.tongueLen = 0;
    this.damage = 15;
    this.climbing = true;  // false while it is not moving (intro)
  }

  get cx() { return this.x + this.w / 2; }

  update(game, rising = true) {
    this.t++;
    const p = game.player;
    if (rising) {
      this.speed = Math.min(0.62, 0.4 + this.t / 18000);
      this.y -= this.speed;
      const maxGap = VIEW_GAP;
      if (this.y - p.y > maxGap) this.y = p.y + maxGap;
      const dx = p.cx - this.cx;
      this.x += Math.max(-0.6, Math.min(0.6, dx * 0.02));
      this.x = Math.max(0, Math.min(game.level.pixelW - this.w, this.x));
    }

    // tongue flick upward when the mouse is close above
    if (this.tongueCool > 0) this.tongueCool--;
    const above = this.y - (p.y + p.h);
    if (this.tongue === 0 && this.tongueCool === 0 && above > 0 && above < 80 && Math.abs(p.cx - this.cx) < 28) {
      this.tongue = 34;
      sfx.stab();
    }
    if (this.tongue > 0) {
      this.tongue--;
      const t = 34 - this.tongue;
      this.tongueLen = t < 10 ? t * 7 : t < 20 ? 70 : Math.max(0, 70 - (t - 20) * 5);
      if (this.tongue === 0) this.tongueCool = 120;
    }
  }

  // The part that catches the mouse (head and arms)
  catchBox() {
    return { x: this.x - 4, y: this.y, w: this.w + 8, h: 18 };
  }

  attackBox() {
    if (this.tongue <= 0 || this.tongueLen < 4) return null;
    return { x: this.cx - 2, y: this.y - this.tongueLen, w: 4, h: this.tongueLen, damage: this.damage };
  }

  draw(ctx, game) {
    const cam = game.cam;
    const set = game.sprites.anteater.rear;
    const img = (this.t >> 4) % 2 ? set.r : set.l; // arms reaching up, left / right
    const sx = Math.round(this.cx - SW / 2 - cam.x);
    const sy = Math.round(this.y - 4 - cam.y);
    if (this.tongue > 0 && this.tongueLen > 0) {
      ctx.fillStyle = K;
      ctx.fillRect(Math.round(this.cx - 2 - cam.x), Math.round(this.y - this.tongueLen - cam.y), 4, this.tongueLen + 20);
      ctx.fillStyle = TONGUE;
      ctx.fillRect(Math.round(this.cx - 1 - cam.x), Math.round(this.y - this.tongueLen + 1 - cam.y), 2, this.tongueLen + 18);
    }
    ctx.drawImage(img, sx, sy);
    // below the screen: a warning arrow showing how close it is
    const screenY = this.y - cam.y;
    if (screenY > game.viewH - 6) {
      const close = screenY < game.viewH + 60;
      if (!close || (game.frame >> 3) % 2) {
        const ax = Math.max(8, Math.min(game.viewW - 16, Math.round(this.cx - cam.x) - 4));
        const ay = game.viewH - 46;
        ctx.fillStyle = K;
        ctx.fillRect(ax - 1, ay - 1, 10, 10);
        ctx.fillStyle = close ? '#ff5050' : '#f8d838';
        ctx.fillRect(ax + 3, ay, 2, 5);
        ctx.fillRect(ax + 3, ay + 6, 2, 2);
      }
    }
  }
}

const VIEW_GAP = 250; // how far below the mouse it may fall behind, in pixels
