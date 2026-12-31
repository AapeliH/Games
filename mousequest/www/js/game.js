// Game state machine:
//   title -> overworld (free roaming, worldmap.js) <-> play -> (pause | dying | clear) -> back to map
//   out of lives -> gameover -> title;  first time every level is cleared -> ending -> map

import { TILE, VIEW_H, PLAYER } from './config.js';
import { Level, HAZARD } from './level.js';
import { LEVELS, getLevel } from './levels/index.js';
import { overlap } from './entity.js';
import { Player } from './player.js';
import { Beetle, Bat, Ant, JumpPad, Cheese, HeartItem, NeedlePickup, ItemPickup, SqueakWave, Door } from './entities.js';
import { ITEMS, WEAPONS } from './items.js';
import { SPELLS } from './spells.js';
import { TurtleBoss, buildTurtleSprites } from './boss.js';
import { AnteaterBoss, ClimbingAnteater, buildAnteaterSprites } from './anteater.js';
import { Inventory } from './inventory.js';
import { drawOrbs, drawBelt, drawBag, drawBossBar, drawSpell, beltSlotAt, bagCellAt, spellBoxAt } from './ui.js';
import { rollLoot } from './loot.js';
import { WorldMap } from './worldmap.js';
import { buildSprites, drawText, textWidth } from './gfx.js';
import { buildTileset, decorAt } from './tiles.js';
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
    this.sprites.turtle = buildTurtleSprites();
    this.sprites.anteater = buildAnteaterSprites();
    this.tilesets = {};
    this.backgrounds = {};
    this.lives = PLAYER.startLives;
    this.score = 0;
    this.cheese = 0;
    this.weapon = null; // weapon in hand: null (ears) or a key of WEAPONS
    this.bonusHp = 0;   // permanent max health gained (pizza)
    this.bonusMana = 0; // permanent max mana gained (purple flask)
    this.defeatedBosses = new Set();
    this.spells = ['squeak']; // known spells (keys of SPELLS)
    this.spell = 'squeak';    // the one J casts; K switches
    this.quests = {};         // quest id -> 'given' | 'done' (quests.js)
    this.muted = false;
    this.cleared = new Set(); // ids of cleared levels
    this.inventory = new Inventory();
    this.bagOpen = false;
    this.bagMsg = null;
    this.map = new WorldMap(this);
    this.toast = null; // short notice at the top of the screen, e.g. gamepad connected
    input.onPadChange = (connected) => {
      if (connected) {
        this.showToast('GAMEPAD CONNECTED');
      } else {
        this.showToast('GAMEPAD DISCONNECTED');
        if (this.state === 'play' && !this.bagOpen) this.state = 'pause';
      }
    };
    this.startTitle();
  }

  // ------------------------------------------------------------ state changes

  startTitle() {
    this.state = 'title';
    this.loadLevel(LEVELS[0].id);
  }

  newGame() {
    this.lives = PLAYER.startLives;
    this.score = 0;
    this.cheese = 0;
    this.weapon = null;
    this.bonusHp = 0;
    this.bonusMana = 0;
    this.defeatedBosses = new Set();
    this.spells = ['squeak'];
    this.spell = 'squeak';
    this.quests = {};
    this.cleared = new Set();
    this.inventory = new Inventory();
    this.inventory.add('healthPotion', 2); // a little something to start with
    this.inventory.add('manaPotion', 1);
    this.bagOpen = false;
    this.map.reset();
    this.state = 'map';
  }

  enterLevel(id) {
    this.loadLevel(id);
    this.state = 'play';
    sfx.enter();
  }

  returnToMap(message = null) {
    this.state = 'map';
    this.stateTimer = 0;
    if (message) this.map.flash(message);
  }

  loadLevel(id) {
    this.levelId = id;
    this.level = new Level(getLevel(id));
    const theme = this.level.theme;
    this.tileset = this.tilesets[theme] ||= buildTileset(theme);
    this.bg = this.backgrounds[theme] ||= buildBackground(theme);
    this.enemies = [];
    this.items = [];
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.bumps = new Map();
    this.door = null;
    this.boss = null;
    this.props = [];   // jump pads and other things that act on the mouse
    this.chase = null; // level 4: the anteater climbing after you
    let start = { x: 2, y: 9 };
    for (const s of this.level.spawns) {
      if (s.type === 'P') start = s;
      else this.spawn(s.type, s.x, s.y);
    }
    this.player = new Player(start.x * TILE + 3, start.y * TILE + TILE - 13);
    this.player.maxHp += this.bonusHp;
    this.player.hp = this.player.maxHp;
    this.player.maxMana += this.bonusMana;
    this.player.mana = this.player.maxMana;
    if (this.door && this.enemies.some((e) => e.boss)) this.door.locked = true; // beat the boss first
    if (this.door && this.level.def.chase) this.door.hidden = true;               // appears after the fight
    if (this.level.def.chase) this.startChase(this.level.def.chase);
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
      case 'w': if (!this.owns('needle')) this.items.push(new NeedlePickup(tx, ty)); break;
      case 'p': this.items.push(new ItemPickup('healthPotion', tx, ty)); break;
      case 'q': this.items.push(new ItemPickup('manaPotion', tx, ty)); break;
      case 'T': this.enemies.push(new TurtleBoss(tx, ty)); break;
      case 'A': this.enemies.push(new AnteaterBoss(tx, ty)); break;
      case 'a': this.enemies.push(new Ant(tx, ty)); break;
      case 'J': this.props.push(new JumpPad(tx, ty)); break;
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

  // ---- weapons and equipment

  weaponDamage() {
    return (WEAPONS[this.weapon] || WEAPONS.ears).damage;
  }

  // Is the weapon/item in hand or in the bag?
  owns(id) {
    return this.weapon === id || [...this.inventory.bag, ...this.inventory.belt].some((s) => s && s.id === id);
  }

  // A weapon was found: take it in hand if it hits harder, otherwise put it in the bag.
  // Returns false if it couldn't be taken (bag full).
  giveWeapon(id, bannerLines = null) {
    const w = WEAPONS[id];
    const current = WEAPONS[this.weapon] || WEAPONS.ears;
    if (w.damage > current.damage) {
      const old = this.weapon;
      if (old && !this.inventory.add(old)) {
        this.say('BAG FULL');
        return false;
      }
      this.weapon = id;
    } else if (!this.inventory.add(id)) {
      this.say('BAG FULL');
      return false;
    }
    sfx.item();
    this.showBanner(bannerLines || [`YOU GOT THE ${w.name}!`, `DMG ${w.damage}`], 240);
    return true;
  }

  // Use a weapon from the bag: it goes in hand, the old one goes to the bag
  equip(id) {
    if (this.weapon === id) return 'ALREADY IN YOUR PAWS';
    const old = this.weapon;
    if (old && this.inventory.room(old) < 1) return 'NO ROOM FOR THE OLD WEAPON';
    this.weapon = id;
    if (old) this.inventory.add(old);
    sfx.item();
    return true;
  }

  raiseMaxMana(n) {
    this.bonusMana += n;
    if (this.player) {
      this.player.maxMana += n;
      this.player.mana += n;
    }
    this.say(`MAX MANA +${n}`);
    sfx.oneUp();
  }

  raiseMaxHp(n) {
    this.bonusHp += n;
    if (this.player) {
      this.player.maxHp += n;
      this.player.hp += n;
    }
    this.say(`MAX HEALTH +${n}`);
    sfx.oneUp();
  }

  damageText(n, x, y) {
    this.texts.push({ x, y, text: String(n), life: 30, color: '#ff7070' });
  }

  // ---- bosses

  bossIntro(boss) {
    this.boss = boss;
    this.showBanner([boss.name], 120);
    sfx.roar();
  }

  // ---- the chase (levels with `chase` in their definition, e.g. the big tree)
  //   intro  -> a moment to get going; the anteater appears below
  //   chase  -> it climbs after you; if it reaches you, you are caught
  //   arrive -> you reached the arena at the top: it climbs up after you
  //   boss   -> the fight; the camera stays on the arena

  startChase(def) {
    const p = this.player;
    this.chase = {
      def,
      phase: 'intro',
      t: 0,
      arenaTop: def.arenaTop * TILE,
      floorY: def.floorRow * TILE,
      climber: new ClimbingAnteater(p.cx, p.y + 120),
    };
    this.showBanner([this.level.name, 'CLIMB! GRUBSNOUT IS COMING!'], 170);
  }

  updateChase() {
    const ch = this.chase;
    if (!ch) return;
    const p = this.player;
    ch.t++;
    const c = ch.climber;
    if (ch.phase === 'intro') {
      c.update(this, false);
      if (ch.t === 60) sfx.roar();
      if (ch.t > 150) ch.phase = 'chase';
    } else if (ch.phase === 'chase') {
      c.update(this, true);
      if (this.state === 'play' && (overlap(p, c.catchBox()) || p.y > c.y + 12)) {
        this.say('CAUGHT!');
        return this.killPlayer();
      }
      // made it to the top: standing on the arena floor
      if (p.onGround && p.y + p.h <= ch.floorY + 1) {
        ch.phase = 'arrive';
        ch.t = 0;
        // the way down is closed: ladder tops in the floor become branches
        const row = ch.def.floorRow;
        for (let tx = 0; tx < this.level.w; tx++) if (this.level.isLadder(tx, row)) this.level.set(tx, row, '=');
      }
    } else if (ch.phase === 'arrive') {
      // it hurries up to the arena, then leaps onto the floor
      c.y -= 3;
      c.x += Math.sign(this.level.pixelW / 2 - c.cx) * Math.min(2, Math.abs(this.level.pixelW / 2 - c.cx));
      if (c.y < ch.floorY + 20) {
        const side = p.cx < this.level.pixelW / 2 ? 1 : -1; // land on the far side from the mouse
        const tx = Math.floor((this.level.pixelW / 2 + side * 6 * TILE) / TILE);
        const boss = new AnteaterBoss(tx, ch.def.floorRow - 1, { id: 'grubsnout-tree', name: 'GRUBSNOUT RETURNS', hp: 120, drops: [] });
        boss.y = ch.floorY + 8; // start below the floor and leap up through it
        boss.vy = -7.5;
        boss.awake = true;
        this.enemies.push(boss);
        ch.phase = 'boss';
        ch.climber = null;
        sfx.roar();
      }
    }
    if (c && ch.climber) {
      const box = c.attackBox();
      if (box && overlap(p, box)) this.hurtPlayer(box.x + box.w / 2, box.damage);
    }
  }

  showToast(text, t = 150) {
    this.toast = { text, t };
  }

  bossDefeated(boss) {
    this.defeatedBosses.add(boss.id);
    for (let i = 0; i < 4; i++) this.poof(boss.cx + (i - 1.5) * 8, boss.cy - (i % 2) * 8);
    if (this.door) this.door.locked = false;
    if (this.door && this.door.hidden) {
      this.door.hidden = false;
      for (let i = 0; i < 3; i++) this.poof(this.door.x + 4, this.door.y + 6 + i * 8);
      this.showBanner([`${boss.name} IS DEFEATED!`, 'A DOOR APPEARS!'], 240);
    } else {
      this.showBanner([`${boss.name} IS DEFEATED!`, 'THE WAY OUT IS OPEN'], 240);
    }
    sfx.bossDown();
    this.input.rumble(0.8, 400);
  }

  // Called when an enemy dies: guaranteed boss drops the first time, else roll its loot table
  dropLoot(enemy) {
    if (enemy.drops && !this.defeatedBosses.has(enemy.id)) {
      const ids = enemy.drops.filter((id) => !(ITEMS[id].weapon && this.owns(id)));
      ids.forEach((id, i) => {
        const drop = new ItemPickup(id).makeDrop(enemy.cx, enemy.cy);
        drop.vx = (i - (ids.length - 1) / 2) * 1.6;
        drop.life = Infinity; // boss loot never vanishes
        this.items.push(drop);
      });
      return;
    }
    let item = rollLoot(enemy.loot);
    if (item === 'heart' && this.player.hp >= this.player.maxHp) item = 'cheese'; // no wasted hearts
    let drop = null;
    if (item === 'cheese') drop = new Cheese();
    else if (item === 'heart') drop = new HeartItem();
    else if (ITEMS[item]) drop = new ItemPickup(item);
    if (drop) this.items.push(drop.makeDrop(enemy.cx, enemy.cy));
  }

  // Short floating message above the mouse
  say(text) {
    const p = this.player;
    this.texts.push({ x: p.cx, y: p.y - 6, text, life: 50 });
  }

  // Cast the selected spell (J): costs mana
  castSpell() {
    const p = this.player;
    const sp = SPELLS[this.spell];
    if (p.mana < sp.cost) {
      this.say('NO MANA');
      sfx.bump();
      return;
    }
    p.mana -= sp.cost;
    const Proj = sp.projectile;
    const x = p.facing > 0 ? p.x + p.w : p.x - 8;
    this.projectiles.push(new Proj(x, p.y + (Proj === SqueakWave ? 1 : 3), p.facing, sp));
    if (this.spell === 'fireball') sfx.fireball();
    else sfx.magic();
  }

  // Switch to the next known spell (K, or tap the spell box)
  nextSpell() {
    if (this.spells.length < 2) {
      if (this.state === 'play') this.say('ONLY ONE SPELL');
      return;
    }
    this.spell = this.spells[(this.spells.indexOf(this.spell) + 1) % this.spells.length];
    sfx.mapStep();
    if (this.state === 'play') this.say(SPELLS[this.spell].name);
  }

  // Learn a new spell (quest reward) and select it
  learnSpell(id) {
    if (!SPELLS[id]) return console.warn(`[game] unknown spell '${id}'`);
    if (!this.spells.includes(id)) this.spells.push(id);
    this.spell = id;
  }

  useBelt(i) {
    if (!this.inventory.belt[i]) return;
    const msg = this.inventory.use(this.inventory.belt, i, this);
    if (msg) {
      this.say(msg);
      sfx.bump();
    } else {
      sfx.heart();
    }
  }

  openBag() {
    this.bagOpen = true;
    this.bagMsg = null;
    sfx.pause();
  }

  closeBag() {
    if (!this.inventory.stash()) {
      this.bagMsg = { text: 'PUT THE ITEM DOWN FIRST', t: 90 };
      return;
    }
    this.bagOpen = false;
  }

  updateBag(inp) {
    const inv = this.inventory;
    if (this.bagMsg && --this.bagMsg.t <= 0) this.bagMsg = null;
    if (inp.pressed('bag') || inp.pressed('pause') || inp.pressed('back')) return this.closeBag();
    if (inp.pressed('left')) inv.moveCursor(-1, 0);
    if (inp.pressed('right')) inv.moveCursor(1, 0);
    if (inp.pressed('up')) inv.moveCursor(0, -1);
    if (inp.pressed('down')) inv.moveCursor(0, 1);
    let msg = null;
    if (inp.pressed('action')) msg = inv.pickOrPlace();
    if (inp.pressed('jump') && !inv.held) {
      const { list, index } = inv.slotAt(inv.cursor.row, inv.cursor.col);
      const had = list[index];
      msg = inv.use(list, index, this);
      if (had && !msg) sfx.heart();
    }
    if (msg) {
      this.bagMsg = { text: msg, t: 90 };
      sfx.bump();
    }
  }

  // Touch / mouse tap on the canvas, in game pixels
  handleTap(x, y) {
    if (this.bagOpen) {
      const cell = bagCellAt(this.viewW, x, y);
      if (cell) {
        const same = cell.row === this.inventory.cursor.row && cell.col === this.inventory.cursor.col;
        this.inventory.cursor = cell;
        if (same) {
          // a second tap on the same cell picks up / puts down
          const msg = this.inventory.pickOrPlace();
          if (msg) this.bagMsg = { text: msg, t: 90 };
        }
      }
      return;
    }
    if (this.state === 'play') {
      const i = beltSlotAt(this.viewW, x, y);
      if (i >= 0) this.useBelt(i);
      else if (spellBoxAt(this.viewW, x, y)) this.nextSpell();
    }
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
    for (const e of this.enemies) if (overlap(box, e)) e.hurt(this, e.stompDamage, 0);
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

  hurtPlayer(fromX, damage = PLAYER.contactDamage) {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'play') return;
    p.hp -= damage;
    p.healLeft = 0;
    if (p.hp <= 0) return this.killPlayer();
    sfx.hurt();
    this.input.rumble(0.5, 150);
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
    this.input.rumble(1, 500);
  }

  updateCamera(snap = false) {
    const p = this.player;
    const L = this.level;
    // narrower than the screen: centre it; otherwise follow the mouse
    const tx = L.pixelW <= this.viewW ? (L.pixelW - this.viewW) / 2 : Math.max(0, Math.min(L.pixelW - this.viewW, p.cx - this.viewW / 2 + p.facing * 24));
    // tall levels show more of what is above (you are climbing up)
    const bias = L.def.rows ? this.viewH * 0.12 : 0;
    let ty = Math.max(0, Math.min(L.pixelH - this.viewH, p.cy - this.viewH / 2 - bias));
    if (this.chase && (this.chase.phase === 'arrive' || this.chase.phase === 'boss')) ty = this.chase.arenaTop; // fight on one screen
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

    // backpack: pauses the game while open (in a level or on the overworld)
    if (this.bagOpen) {
      this.updateBag(inp);
      return;
    }
    if (inp.pressed('bag') && (this.state === 'play' || this.state === 'map')) {
      this.openBag();
      return;
    }
    if (this.state === 'play') {
      for (let i = 0; i < 4; i++) if (inp.pressed('belt' + (i + 1))) this.useBelt(i);
    }
    if (inp.pressed('spell') && this.state === 'play') this.nextSpell();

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
        if (inp.pressed('pause') || inp.pressed('start') || inp.pressed('back')) this.state = 'play';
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
          const firstClear = !this.cleared.has(this.levelId);
          this.cleared.add(this.levelId);
          if (firstClear && LEVELS.every((l) => this.cleared.has(l.id))) {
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
          e.hurt(this, this.weaponDamage(), p.attackType === 'stab' ? p.facing : Math.sign(e.cx - p.cx) || 1);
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
          e.hurt(this, this.weaponDamage(), 0);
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
        e.hurt(this, e.stompDamage, 0);
        p.vy = PLAYER.stompBounce;
        sfx.stomp();
      } else if (e.hurtTimer === 0) {
        this.hurtPlayer(e.cx, e.damage);
      }
    }

    // enemy attacks besides body contact (the turtle's stick, the anteater's
    // tongue and shockwaves): attackBox() gives one box or a list; a box may
    // carry its own damage
    for (const e of this.enemies) {
      if (e.dead) continue;
      for (const box of [].concat(e.attackBox() || [])) {
        if (overlap(p, box)) this.hurtPlayer(box.x + box.w / 2, box.damage || e.damage);
      }
    }

    for (const pr of this.projectiles) pr.update(this);
    this.projectiles = this.projectiles.filter((pr) => !pr.dead);

    for (const it of this.items) {
      it.update(this);
      if (!it.dead && overlap(p, it)) it.collect(this);
    }
    for (const pr of this.props) pr.update(this);
    this.updateChase();

    const door = this.door && !this.door.hidden ? this.door : null;
    if (door && door.locked && overlap(p, door) && this.frame % 90 === 0) this.say('LOCKED');
    if (door && !door.locked && this.state === 'play' && overlap(p, door)) {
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
      if (this.bagOpen) drawBag(ctx, this.viewW, this.sprites, this.inventory, this.bagMsg && this.bagMsg.text, this.weapon, this.bagHelp());
      this.drawToast();
      return;
    }
    drawBackground(ctx, this.bg, this.cam, this.viewW, this.viewH);
    this.drawTiles();

    if (this.door && !this.door.hidden) this.door.draw(ctx, this);
    for (const pr of this.props) pr.draw(ctx, this);
    for (const it of this.items) it.draw(ctx, this);
    for (const e of this.enemies) e.draw(ctx, this);
    if (this.chase && this.chase.climber) this.chase.climber.draw(ctx, this);
    for (const pr of this.projectiles) pr.draw(ctx, this);
    if (this.state !== 'title') this.player.draw(ctx, this, this.state === 'dying' ? 'jump' : null);

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - this.cam.x), Math.round(pt.y - this.cam.y), pt.size, pt.size);
    }
    for (const t of this.texts) {
      drawText(ctx, t.text, Math.round(t.x - this.cam.x - textWidth(t.text) / 2), Math.round(t.y - this.cam.y), t.color || '#ffffff');
    }

    if (this.state === 'title') {
      this.drawTitle();
    } else {
      this.drawHud();
      this.drawOverlay();
      if (this.bagOpen) drawBag(ctx, this.viewW, this.sprites, this.inventory, this.bagMsg && this.bagMsg.text, this.weapon, this.bagHelp());
    }
    this.drawToast();
  }

  bagHelp() {
    return this.input.device === 'touch' ? 'TAP 2X:MOVE  BAG:CLOSE' : this.input.fmt('{jump}:USE  {action}:MOVE  {back}:CLOSE');
  }

  drawToast() {
    if (!this.toast) return;
    if (--this.toast.t <= 0) {
      this.toast = null;
      return;
    }
    const text = this.toast.text;
    const w = textWidth(text) + 12;
    const x = Math.round((this.viewW - w) / 2);
    const y = this.state === 'title' ? 160 : 36; // below the title text / boss bar
    this.ctx.fillStyle = 'rgba(0,0,0,0.75)';
    this.ctx.fillRect(x, y, w, 13);
    drawText(this.ctx, text, x + 6, y + 4, '#80e0ff');
  }

  drawTiles() {
    const ctx = this.ctx;
    const ts = this.tileset;
    const L = this.level;
    // (outside a level that is narrower than the screen, draw solid wall)
    const x0 = Math.floor(this.cam.x / TILE);
    const x1 = Math.floor((this.cam.x + this.viewW) / TILE);
    const y0 = Math.max(0, Math.floor(this.cam.y / TILE));
    const y1 = Math.min(L.h - 1, Math.floor((this.cam.y + this.viewH) / TILE));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = tx < 0 || tx >= L.w ? '#' : L.tiles[ty][tx];
        let img = null;
        switch (c) {
          case '#':
            if (!L.isSolid(tx, ty - 1) && ty > 0) img = ts.groundTop;
            else if (ty < L.h - 1 && L.get(tx, ty + 1) !== '#' && !L.isSolid(tx, ty + 1)) img = ts.groundUnder;
            else img = ts.ground;
            break;
          case 'B': img = ts.brick; break;
          case 'S': img = ts.stone; break;
          case '=': img = ts.plat; break;
          case 'H':
            // a ladder whose top sits in a row of platforms gets the platform behind it
            if (L.isLadderTop(tx, ty) && (L.get(tx - 1, ty) === '=' || L.get(tx + 1, ty) === '=')) {
              ctx.drawImage(ts.plat, Math.round(tx * TILE - this.cam.x), Math.round(ty * TILE - this.cam.y));
            }
            img = ts.ladder;
            break;
          case '^': img = ts.spike; break;
        }
        if (!img) continue;
        const bump = this.bumps.get(`${tx},${ty}`);
        const oy = bump !== undefined ? BUMP_OFFSETS[bump] : 0;
        const sx = Math.round(tx * TILE - this.cam.x);
        const sy = Math.round(ty * TILE - this.cam.y + oy);
        ctx.drawImage(img, sx, sy);
        if (c === '#') {
          // rough dark edge where the ground ends at a pit or wall face
          ctx.fillStyle = ts.edge;
          if (!L.isSolid(tx - 1, ty) && tx > 0) ctx.fillRect(sx, sy + (img === ts.groundTop ? 1 : 0), 1, TILE);
          if (!L.isSolid(tx + 1, ty) && tx < L.w - 1) ctx.fillRect(sx + TILE - 1, sy + (img === ts.groundTop ? 1 : 0), 1, TILE);
          // a plant, crystal or pebbles on top of some ground tiles
          if (img === ts.groundTop && L.get(tx, ty - 1) === ' ') {
            const d = decorAt(tx, ty);
            if (d) {
              const spr = ts.decor[d];
              ctx.drawImage(spr, sx + ((tx * 5) % (TILE - spr.width + 1)), sy - spr.height + 1);
            }
          }
        }
      }
    }
  }

  centerText(text, y, color = '#ffffff', scale = 1) {
    drawText(this.ctx, text, Math.round((this.viewW - textWidth(text, scale)) / 2), y, color, scale);
  }

  drawHud(inLevel = true) {
    const ctx = this.ctx;
    const s = this.sprites;
    if (inLevel) {
      drawOrbs(ctx, this.viewW, this.player);
      drawBelt(ctx, this.viewW, this.sprites, this.inventory);
      drawSpell(ctx, this.viewW, SPELLS[this.spell], this.spells.length > 1 ? this.input.label('spell') : null, this.player.mana);
    }
    ctx.drawImage(s.cheeseIcon, 6, 6);
    drawText(ctx, 'X' + String(this.cheese).padStart(2, '0'), 16, 7, '#fff8a0');
    ctx.drawImage(s.headIcon, 42, 5);
    drawText(ctx, 'X' + this.lives, 52, 7);
    // weapon in hand and its damage
    const w = WEAPONS[this.weapon] || WEAPONS.ears;
    ctx.drawImage(this.weapon ? s[ITEMS[this.weapon].sprite] : s.headIcon, 70, this.weapon ? 3 : 5);
    drawText(ctx, `DMG ${w.damage}`, 84, 7, '#ffb080');
    if (inLevel && this.boss && !this.boss.dead) drawBossBar(ctx, this.viewW, this.boss);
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
        this.centerText(this.input.fmt('{action}: BACK TO MAP'), 94, '#a8d8ff');
        break;
      case 'clear':
        band(66, 34);
        this.centerText('LEVEL CLEAR!', 72, '#f8d838', 2);
        this.centerText('+1000', 88);
        break;
      case 'gameover':
        band(60, 50);
        this.centerText('GAME OVER', 68, '#ff6060', 2);
        if (this.stateTimer > 60 && (this.frame >> 5) % 2 === 0) this.centerText(this.input.fmt('PRESS {jump}'), 92);
        break;
      case 'ending':
        band(50, 70);
        this.centerText('THE END...', 58, '#f8d838', 2);
        this.centerText('FOR NOW! MORE ADVENTURES', 80);
        this.centerText('COMING SOON', 90);
        if (this.stateTimer > 60 && (this.frame >> 5) % 2 === 0) this.centerText(this.input.fmt('PRESS {jump}'), 106);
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
    const inp = this.input;
    if ((this.frame >> 5) % 2 === 0) this.centerText(inp.fmt('PRESS {jump} TO START'), 108, '#ffffff');
    const help = inp.device === 'touch'
      ? ['USE THE ON-SCREEN BUTTONS', 'TAP A BELT SLOT TO DRINK', 'FIND A WEAPON ON YOUR WAY!']
      : ['{move} MOVE  {jump} JUMP  {action} ATTACK', '{magic} MAGIC  {spell} SPELL  {bag} BAG', 'BELT: {belt}'];
    help.forEach((line, i) => this.centerText(inp.fmt(line), 122 + i * 10, '#a8d8ff'));
  }
}
