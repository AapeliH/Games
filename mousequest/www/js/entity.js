// Base class for anything that moves: axis-separated AABB vs. tile collision.

import { TILE } from './config.js';
import { SOLID } from './level.js';

export const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class Entity {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.hitWall = 0;     // -1 left, 1 right, 0 none (set by move)
    this.headTile = null; // {tx, ty} of the block hit from below (set by move)
    this.facing = 1;
    this.dead = false;
    this.dropThrough = false; // true: fall through one-way platforms (climbing down a ladder)
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  move(level) {
    this.hitWall = 0;
    this.headTile = null;

    // --- horizontal ---
    this.x += this.vx;
    if (this.vx !== 0) {
      const top = Math.floor(this.y / TILE);
      const bot = Math.floor((this.y + this.h - 0.01) / TILE);
      if (this.vx > 0) {
        const tx = Math.floor((this.x + this.w - 0.01) / TILE);
        for (let ty = top; ty <= bot; ty++) {
          if (level.isSolid(tx, ty)) {
            this.x = tx * TILE - this.w;
            this.vx = 0;
            this.hitWall = 1;
            break;
          }
        }
      } else {
        const tx = Math.floor(this.x / TILE);
        for (let ty = top; ty <= bot; ty++) {
          if (level.isSolid(tx, ty)) {
            this.x = (tx + 1) * TILE;
            this.vx = 0;
            this.hitWall = -1;
            break;
          }
        }
      }
    }

    // --- vertical ---
    const prevBottom = this.y + this.h;
    this.y += this.vy;
    this.onGround = false;
    const left = Math.floor(this.x / TILE);
    const right = Math.floor((this.x + this.w - 0.01) / TILE);
    if (this.vy >= 0) {
      const ty = Math.floor((this.y + this.h - 0.01) / TILE);
      for (let tx = left; tx <= right; tx++) {
        const c = level.get(tx, ty);
        const oneWay = !this.dropThrough && level.isOneWay(tx, ty) && prevBottom <= ty * TILE + 0.01;
        if (SOLID.has(c) || oneWay) {
          this.y = ty * TILE - this.h;
          this.vy = 0;
          this.onGround = true;
          break;
        }
      }
    } else {
      const ty = Math.floor(this.y / TILE);
      let hit = null;
      for (let tx = left; tx <= right; tx++) {
        if (level.isSolid(tx, ty)) {
          // prefer the block under the entity's centre (feels fair when bumping)
          if (!hit || tx === Math.floor(this.cx / TILE)) hit = { tx, ty };
        }
      }
      if (hit) {
        this.y = (ty + 1) * TILE;
        this.vy = 0;
        this.headTile = hit;
      }
    }
  }
}
