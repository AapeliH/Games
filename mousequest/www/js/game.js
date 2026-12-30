// Game state machine:
//   title -> overworld (free roaming, worldmap.js) <-> play -> (pause | dying | clear) -> back to map
//   out of lives -> gameover -> title;  first time every level is cleared -> ending -> map

import { TILE, VIEW_H, PLAYER } from './config.js';
import { Level, HAZARD } from './level.js';
import { LEVELS } from './levels.js';
import { overlap } from './entity.js';
import { Player } from './player.js';
import { Beetle, Bat, Cheese, HeartItem, NeedlePickup, Door } from './entities.js';
import { rollLoot } from './loot.js';
import { WorldMap } from './worldmap.js';
import { buildSprites, drawText, textWidth } from './gfx.js';
import { buildTileset } from './tiles.js';
import { buildBackground, drawBackground } from './background.js';
import { sfx, toggleMute } from './audio.js';

const BUMP_OFFSETS = [0, -2, -4, -5, -5, -4, -2, -1];

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.viewW = 320;
    this.viewH = VIEW_H;
    this.frame = 0;
    this.sprites = buildSprites();
    this.tilesets = {};
    this.backgrounds = {};
    this.lives = PLAYER.startLives;
    this.score = 0;
    this.cheese = 0;
    this.weapon = null; // equipment: null (ears only) or 'needle'
    this.muted = false;
    this.cleared = new Set(); // indexes of cleared levels
    this.map = new WorldMap(this);
    this.startTitle();
  }

  // ------------------------------------------------------------ state changes

  startTitle() {
    this.state = 'title';
    this.loadLevel(0);
  }

  newGame() {
    this.lives = PLAYER.startLives;
    this.score = 0;
    this.cheese = 0;
    this.weapon = null;
    this.cleared = new Set();
    this.map.reset();
    this.state = 'map';
  }

  enterLevel(index) {
    this.loadLevel(index);
    this.state = 'play';
    sfx.enter();
  }

  returnToMap(message = null) {
    this.state = 'map';
    this.stateTimer = 0;
    if (message) this.map.flash(message);
  }

  loadLevel(index) {
    this.levelIndex = index;
    this.level = new Level(LEVELS[index]);
    const theme = this.level.theme;
    this.tileset = this.tilesets[theme] ||= buildTileset(theme);
    this.bg = this.backgrounds[theme] ||= buildBackground(theme);
    this.enemies = [];
    this.items = [];
    this.particles = [];
    this.texts = [];
    this.bumps = new Map();
    this.door = null;
    let start = { x: 2, y: 9 };
    for (const s of this.level.spawns) {
      if (s.type === 'P') start = s;
      else this.spawn(s.type, s.x, s.y);
    }
    this.player = new Player(start.x * TILE + 3, start.y * TILE + TILE - 13);
    this.cam = { x: 0, y: 0 };
    this.updateCamera(true);
    this.stateTimer = 0;
    this.showBanner([this.level.name], 150);
  }

  showBanner(lines, frames) {
    this.banner = { lines, t: frames };
  }

  // Map character -> entity. Register new enemy / item types here.
  spawn(type, tx, ty) {
    switch (type) {
      case 'e': this.enemies.push(new Beetle(tx, ty)); break;
      case 'b': this.enemies.push(new Bat(tx, ty)); break;
      case 'c': this.items.push(new Cheese(tx, ty)); break;
      case 'h': this.items.push(new HeartItem(tx, ty)); break;
      case 'w': if (this.weapon !== 'needle') this.items.push(new NeedlePickup(tx, ty)); break;
      case 'D': this.door = new Door(tx, ty); break;
    }
  }

  // ------------------------------------------------------------ helpers used by entities

  addScore(n, x, y) {
    this.score += n;
    if (x !== undefined) this.texts.push({ x, y, text: String(n), life: 40 });
  }

  addCheese(n) {
    this.cheese += n;
    this.score += 10 * n;
    if (this.cheese >= PLAYER.cheesePerLife) {
      this.cheese -= PLAYER.cheesePerLife;
      this.lives++;
      sfx.oneUp();
      this.texts.push({ x: this.player.cx, y: this.player.y, text: '1UP', life: 60 });
    }
  }

  // Called when an enemy dies: roll its loot table and toss the item out
  dropLoot(enemy) {
    let item = rollLoot(enemy.loot);
    if (item === 'heart' && this.player.hp >= PLAYER.maxHp) item = 'cheese'; // no wasted hearts
    const make = { cheese: () => new Cheese(), heart: () => new HeartItem() }[item];
    if (make) this.items.push(make().makeDrop(enemy.cx, enemy.cy));
  }

  poof(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.particles.push({ x, y, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, life: 18, color: i % 2 ? '#ffffff' : '#c0c0d0', size: 2, grav: 0 });
    }
  }

  sparkle(x, y) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({ x, y, vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 2, life: 16, color: '#fff8a0', size: 1, grav: 0.05 });
    }
  }

  // Player's head (or needle) hit a block
  bumpTile(tx, ty) {
    if (this.level.get(tx, ty) === 'B') return this.breakBrick(tx, ty);
    sfx.bump();
  }

  breakBrick(tx, ty) {
    this.level.set(tx, ty, ' ');
    sfx.brick();
    const x = tx * TILE + 8;
    const y = ty * TILE + 8;
    for (const [vx, vy] of [[-1.2, -4], [1.2, -4], [-0.8, -2.5], [0.8, -2.5]]) {
      this.particles.push({ x, y, vx, vy, life: 50, color: this.level.theme === 'cave' ? '#3a5aa0' : '#c85010', size: 4, grav: 0.25 });
    }
    this.score += 50;
    this.hitEnemiesOnTop(tx, ty);
  }

  hitEnemiesOnTop(tx, ty) {
    const box = { x: tx * TILE, y: ty * TILE - 4, w: TILE, h: 4 };
    for (const e of this.enemies) if (overlap(box, e)) e.hurt(this, 99, 0);
  }

  // Needle stab / downthrust breaks bricks. Returns true if it hit one.
  hitTilesIn(box) {
    let hit = false;
    const x0 = Math.floor(box.x / TILE), x1 = Math.floor((box.x + box.w - 0.01) / TILE);
    const y0 = Math.floor(box.y / TILE), y1 = Math.floor((box.y + box.h - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.level.get(tx, ty) === 'B') {
          this.breakBrick(tx, ty);
          hit = true;
        }
      }
    }
    return hit;
  }

  touchingHazard(p) {
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.01) / TILE);
    const y0 = Math.floor(p.y / TILE), y1 = Math.floor((p.y + p.h - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (HAZARD.has(this.level.get(tx, ty)) && overlap(p, { x: tx * TILE + 2, y: ty * TILE + 8, w: 12, h: 8 })) return true;
      }
    }
    return false;
  }

  hurtPlayer(fromX) {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'play') return;
    p.hp--;
    if (p.hp <= 0) return this.killPlayer();
    sfx.hurt();
    p.invuln = PLAYER.invulnFrames;
    p.vx = (p.cx < fromX ? -1 : 1) * 2;
    p.vy = -3;
    p.knock = 14;
    p.attack = 0;
  }

  killPlayer() {
    const p = this.player;
    p.hp = 0;
    p.vy = -5;
    p.vx = 0;
    p.invuln = 0;
    this.state = 'dying';
    this.stateTimer = 0;
    sfx.die();
  }

  updateCamera(snap = false) {
    const p = this.player;
    const tx = Math.max(0, Math.min(this.level.pixelW - this.viewW, p.cx - this.viewW / 2 + p.facing * 24));
    const ty = Math.max(0, Math.min(this.level.pixelH - this.viewH, p.cy - this.viewH / 2));
    if (snap) {
      this.cam.x = tx;
      this.cam.y = ty;
    } else {
      this.cam.x += (tx - this.cam.x) * 0.12;
      this.cam.y += (ty - this.cam.y) * 0.12;
    }
  }

  // ------------------------------------------------------------ update

  update() {
    this.frame++;
    const inp = this.input;
    if (inp.pressed('mute')) this.muted = toggleMute();
    const confirm = inp.pressed('jump') || inp.pressed('start');

    switch (this.state) {
      case 'title':
        this.cam.x = (this.frame * 0.4) % Math.max(1, this.level.pixelW - this.viewW);
        if (confirm) this.newGame();
        break;

      case 'play':
        if (inp.pressed('pause') || inp.pressed('start')) {
          this.state = 'pause';
          sfx.pause();
          return;
        }
        this.updatePlay();
        break;

      case 'map':
        this.map.update(inp);
        return;

      case 'pause':
        if (inp.pressed('pause') || inp.pressed('start')) this.state = 'play';
        else if (inp.pressed('action')) this.returnToMap(); // quit the level
        return;

      case 'dying': {
        const p = this.player;
        this.stateTimer++;
        if (this.stateTimer > 30) {
          p.vy += 0.25;
          p.y += p.vy;
        }
        if (this.stateTimer > 140) {
          this.lives--;
          if (this.lives <= 0) {
            this.state = 'gameover';
            this.stateTimer = 0;
          } else {
            this.returnToMap();
          }
        }
        break;
      }

      case 'clear':
        this.stateTimer++;
        if (this.stateTimer > 160) {
          const firstClear = !this.cleared.has(this.levelIndex);
          this.cleared.add(this.levelIndex);
          if (firstClear && this.cleared.size === LEVELS.length) {
            this.state = 'ending';
            this.stateTimer = 0;
          } else {
            this.returnToMap(firstClear ? 'LEVEL CLEARED! EXPLORE FOR MORE' : null);
          }
        }
        break;

      case 'gameover':
        this.stateTimer++;
        if (this.stateTimer > 60 && confirm) this.startTitle();
        break;

      case 'ending':
        this.stateTimer++;
        if (this.stateTimer > 60 && confirm) this.returnToMap();
        break;
    }

    this.updateEffects();
  }

  updatePlay() {
    const p = this.player;
    p.update(this);

    if (p.y > this.level.pixelH + 8) return this.killPlayer();
    if (this.touchingHazard(p)) {
      this.hurtPlayer(p.cx - p.facing);
      if (this.state === 'play') p.vy = -4;
    }

    for (const e of this.enemies) e.update(this);

    // needle stab or ear spin
    const ab = p.attackBox();
    if (ab) {
      for (const e of this.enemies) {
        if (!e.dead && e.hurtTimer === 0 && overlap(ab, e)) {
          e.hurt(this, 1, p.attackType === 'stab' ? p.facing : Math.sign(e.cx - p.cx) || 1);
          sfx.hit();
        }
      }
      if (p.attackType === 'stab') this.hitTilesIn(ab); // only the needle breaks bricks
    }

    // downthrust
    const db = p.downBox();
    if (db) {
      let bounced = false;
      for (const e of this.enemies) {
        if (!e.dead && overlap(db, e)) {
          e.hurt(this, 1, 0);
          sfx.hit();
          bounced = true;
        }
      }
      if (this.hitTilesIn(db)) bounced = true;
      if (bounced) p.vy = PLAYER.downthrustBounce;
    }

    // body contact: stomp or get hurt
    for (const e of this.enemies) {
      if (e.dead || !overlap(p, e)) continue;
      const fromAbove = p.vy > 0 && p.y + p.h - p.vy <= e.y + 6;
      if (fromAbove && e.stompable) {
        e.hurt(this, 99, 0);
        p.vy = PLAYER.stompBounce;
        sfx.stomp();
      } else if (e.hurtTimer === 0) {
        this.hurtPlayer(e.cx);
      }
    }

    for (const it of this.items) {
      it.update(this);
      if (!it.dead && overlap(p, it)) it.collect(this);
    }

    if (this.door && this.state === 'play' && overlap(p, this.door)) {
      this.state = 'clear';
      this.stateTimer = 0;
      p.vx = 0;
      this.addScore(1000);
      sfx.clear();
    }

    this.enemies = this.enemies.filter((e) => !e.dead);
    this.items = this.items.filter((i) => !i.dead);
    for (const [k, t] of this.bumps) {
      if (t + 1 >= BUMP_OFFSETS.length) this.bumps.delete(k);
      else this.bumps.set(k, t + 1);
    }
    this.updateCamera();
  }

  updateEffects() {
    for (const pt of this.particles) {
      pt.vy += pt.grav;
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const t of this.texts) {
      t.y -= 0.5;
      t.life--;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (this.banner && this.state === 'play' && --this.banner.t <= 0) this.banner = null;
  }

  // ------------------------------------------------------------ render

  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    if (this.state === 'map') {
      this.map.render(ctx);
      this.drawHud(false);
      return;
    }
    drawBackground(ctx, this.bg, this.cam, this.viewW, this.viewH);
    this.drawTiles();

    if (this.door) this.door.draw(ctx, this);
    for (const it of this.items) it.draw(ctx, this);
    for (const e of this.enemies) e.draw(ctx, this);
    if (this.state !== 'title') this.player.draw(ctx, this, this.state === 'dying' ? 'jump' : null);

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - this.cam.x), Math.round(pt.y - this.cam.y), pt.size, pt.size);
    }
    for (const t of this.texts) {
      drawText(ctx, t.text, Math.round(t.x - this.cam.x - textWidth(t.text) / 2), Math.round(t.y - this.cam.y), '#ffffff');
    }

    if (this.state === 'title') return this.drawTitle();
    this.drawHud();
    this.drawOverlay();
  }

  drawTiles() {
    const ctx = this.ctx;
    const ts = this.tileset;
    const L = this.level;
    const x0 = Math.max(0, Math.floor(this.cam.x / TILE));
    const x1 = Math.min(L.w - 1, Math.floor((this.cam.x + this.viewW) / TILE));
    const y0 = Math.max(0, Math.floor(this.cam.y / TILE));
    const y1 = Math.min(L.h - 1, Math.floor((this.cam.y + this.viewH) / TILE));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = L.tiles[ty][tx];
        let img = null;
        switch (c) {
          case '#': img = L.isSolid(tx, ty - 1) || ty === 0 ? ts.ground : ts.groundTop; break;
          case 'B': img = ts.brick; break;
          case 'S': img = ts.stone; break;
          case '=': img = ts.plat; break;
          case '^': img = ts.spike; break;
        }
        if (!img) continue;
        const bump = this.bumps.get(`${tx},${ty}`);
        const oy = bump !== undefined ? BUMP_OFFSETS[bump] : 0;
        ctx.drawImage(img, Math.round(tx * TILE - this.cam.x), Math.round(ty * TILE - this.cam.y + oy));
      }
    }
  }

  centerText(text, y, color = '#ffffff', scale = 1) {
    drawText(this.ctx, text, Math.round((this.viewW - textWidth(text, scale)) / 2), y, color, scale);
  }

  drawHud(showHearts = true) {
    const ctx = this.ctx;
    const s = this.sprites;
    if (showHearts) for (let i = 0; i < PLAYER.maxHp; i++) ctx.drawImage(i < this.player.hp ? s.heart : s.heartEmpty, 6 + i * 9, 6);
    ctx.drawImage(s.cheeseIcon, 40, 6);
    drawText(ctx, 'X' + String(this.cheese).padStart(2, '0'), 50, 7, '#fff8a0');
    ctx.drawImage(s.headIcon, 76, 5);
    drawText(ctx, 'X' + this.lives, 86, 7);
    if (this.weapon === 'needle') ctx.drawImage(s.needle, 104, 3);
    const score = String(this.score).padStart(6, '0');
    drawText(ctx, score, this.viewW - textWidth(score) - 6, 7);
    if (this.muted) drawText(ctx, 'MUTE', this.viewW - 30, 16, '#a0a0a0');
  }

  drawOverlay() {
    const ctx = this.ctx;
    const band = (y, h) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, y, this.viewW, h);
    };
    if (this.banner && this.state === 'play' && this.banner.t > 0) {
      const lines = this.banner.lines;
      band(70, 10 + lines.length * 10);
      lines.forEach((line, i) => this.centerText(line, 77 + i * 10, i === 0 ? '#ffffff' : '#a8d8ff'));
    }
    switch (this.state) {
      case 'pause':
        band(66, 40);
        this.centerText('PAUSED', 72, '#ffffff', 2);
        this.centerText('N: BACK TO MAP', 94, '#a8d8ff');
        break;
      case 'clear':
        band(66, 34);
        this.centerText('LEVEL CLEAR!', 72, '#f8d838', 2);
        this.centerText('+1000', 88);
        break;
      case 'gameover':
        band(60, 50);
        this.centerText('GAME OVER', 68, '#ff6060', 2);
        if (this.stateTimer > 60 && (this.frame >> 5) % 2 === 0) this.centerText('PRESS H', 92);
        break;
      case 'ending':
        band(50, 70);
        this.centerText('THE END...', 58, '#f8d838', 2);
        this.centerText('FOR NOW! MORE ADVENTURES', 80);
        this.centerText('COMING SOON', 90);
        if (this.stateTimer > 60 && (this.frame >> 5) % 2 === 0) this.centerText('PRESS H', 106);
        break;
    }
  }

  drawTitle() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,30,0.55)';
    ctx.fillRect(0, 24, this.viewW, 128);
    this.centerText('MOUSE QUEST', 34, '#f8d838', 3);
    const m = this.sprites.mouse[(this.frame >> 4) % 2 ? 'walk1' : 'walk2'].r;
    ctx.drawImage(m, Math.round(this.viewW / 2 - 24), 58, 48, 48);
    if ((this.frame >> 5) % 2 === 0) this.centerText('PRESS H TO START', 112, '#ffffff');
    this.centerText('ARROWS MOVE  H JUMP  N ATTACK', 128, '#a8d8ff');
    this.centerText('FIND A WEAPON ON YOUR WAY!   M: MUTE', 138, '#a8d8ff');
  }
}
