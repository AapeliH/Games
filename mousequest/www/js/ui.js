// Diablo-style HUD pieces: health / mana orbs, the quick belt and the backpack panel.

import { VIEW_H } from './config.js';
import { drawText, textWidth } from './gfx.js';
import { ITEMS, WEAPONS } from './items.js';
import { BAG_COLS, BAG_ROWS, BELT_SIZE } from './inventory.js';

const CELL = 18;

// ------------------------------------------------------------ orbs

function drawOrb(ctx, cx, cy, r, frac, fill, light, empty, value) {
  const level = cy + r - frac * r * 2; // liquid surface
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      let col;
      if (d2 > (r - 1.2) ** 2) col = '#c8a050';         // gold rim
      else if (d2 > (r - 2.2) ** 2) col = '#101018';
      else if (cy + dy >= level) col = dx + dy < -r * 0.6 ? light : fill;
      else col = empty;
      ctx.fillStyle = col;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; // glass glint
  ctx.fillRect(cx - Math.round(r * 0.45), cy - Math.round(r * 0.55), 2, 2);
  ctx.fillRect(cx - Math.round(r * 0.55), cy - Math.round(r * 0.3), 1, 2);
  const text = String(value);
  drawText(ctx, text, cx - Math.floor(textWidth(text) / 2), cy - 2, '#ffffff');
}

export function drawOrbs(ctx, viewW, player) {
  const r = 14;
  const y = VIEW_H - r - 3;
  drawOrb(ctx, r + 4, y, r, player.hp / player.maxHp, '#c82020', '#ff6060', '#2a0a0a', Math.ceil(player.hp));
  drawOrb(ctx, viewW - r - 5, y, r, player.mana / player.maxMana, '#2848d0', '#6890ff', '#0a0a2a', Math.floor(player.mana));
}

// ------------------------------------------------------------ selected spell

export function spellLayout(viewW) {
  return { x: viewW - 56, y: VIEW_H - CELL - 2 };
}

// Box left of the mana orb: the spell J casts and its mana cost (grey when
// there is not enough mana). A K hint shows once there is more than one spell.
// switchLabel: button name that switches spells, or null with only one spell
export function drawSpell(ctx, viewW, spell, switchLabel, mana) {
  const canSwitch = !!switchLabel;
  const { x, y } = spellLayout(viewW);
  drawSlot(ctx, null, x, y, null, { highlight: canSwitch });
  spell.icon(ctx, x + 3, y + 2);
  drawText(ctx, String(spell.cost), x + CELL - 6 * String(spell.cost).length, y + CELL - 6, mana >= spell.cost ? '#90b0ff' : '#606078');
  if (canSwitch && switchLabel.length <= 3) drawText(ctx, switchLabel, x + 1, y - 7, '#f8d838');
}

export function spellBoxAt(viewW, px, py) {
  const { x, y } = spellLayout(viewW);
  return px >= x && px < x + CELL && py >= y && py < y + CELL;
}

// ------------------------------------------------------------ boss health bar

export function drawBossBar(ctx, viewW, boss) {
  const w = Math.min(160, viewW - 120);
  const x = Math.round((viewW - w) / 2);
  const y = 18;
  drawText(ctx, boss.name, x, y, '#ffd0a0');
  ctx.fillStyle = '#101018';
  ctx.fillRect(x - 1, y + 7, w + 2, 6);
  ctx.fillStyle = '#401010';
  ctx.fillRect(x, y + 8, w, 4);
  ctx.fillStyle = boss.invulnerable ? '#a0a0b0' : '#e03030';
  ctx.fillRect(x, y + 8, Math.round((w * Math.max(0, boss.hp)) / boss.maxHp), 4);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y + 8, Math.round((w * Math.max(0, boss.hp)) / boss.maxHp), 1);
}

// ------------------------------------------------------------ slots

function drawSlot(ctx, sprites, x, y, slot, { highlight = false, label = null } = {}) {
  ctx.fillStyle = 'rgba(10,8,20,0.75)';
  ctx.fillRect(x, y, CELL, CELL);
  ctx.fillStyle = highlight ? '#f8d838' : '#606078';
  ctx.fillRect(x, y, CELL, 1);
  ctx.fillRect(x, y + CELL - 1, CELL, 1);
  ctx.fillRect(x, y, 1, CELL);
  ctx.fillRect(x + CELL - 1, y, 1, CELL);
  if (slot) drawItem(ctx, sprites, slot, x, y);
  if (label) drawText(ctx, label, x + 2, y + 2, '#9090a8', 1, null);
}

function drawItem(ctx, sprites, slot, x, y) {
  const img = sprites[ITEMS[slot.id].sprite];
  ctx.drawImage(img, x + Math.floor((CELL - img.width) / 2), y + Math.floor((CELL - img.height) / 2));
  if (slot.count > 1) drawText(ctx, String(slot.count), x + CELL - 6, y + CELL - 7, '#ffffff');
}

// ------------------------------------------------------------ belt (in play)

export function beltLayout(viewW) {
  const x = Math.round((viewW - BELT_SIZE * CELL) / 2);
  return { x, y: VIEW_H - CELL - 2, cell: CELL };
}

export function drawBelt(ctx, viewW, sprites, inventory) {
  const { x, y } = beltLayout(viewW);
  inventory.belt.forEach((slot, i) => drawSlot(ctx, sprites, x + i * CELL, y, slot, { label: String(i + 1) }));
}

// Which belt slot is at canvas point (px, py), or -1
export function beltSlotAt(viewW, px, py) {
  const { x, y } = beltLayout(viewW);
  if (py < y || py >= y + CELL || px < x || px >= x + BELT_SIZE * CELL) return -1;
  return Math.floor((px - x) / CELL);
}

// ------------------------------------------------------------ backpack panel

export function bagLayout(viewW) {
  const w = BAG_COLS * CELL + 12;
  const x = Math.round((viewW - w) / 2);
  const y = 20;
  const gridX = x + 6;
  const gridY = y + 16;
  const beltX = gridX + ((BAG_COLS - BELT_SIZE) * CELL) / 2;
  const beltY = gridY + BAG_ROWS * CELL + 12;
  return { x, y, w, h: beltY + CELL + 28 - y, gridX, gridY, beltX, beltY };
}

// Which cursor cell is at canvas point (px, py), or null
export function bagCellAt(viewW, px, py) {
  const L = bagLayout(viewW);
  if (px >= L.gridX && px < L.gridX + BAG_COLS * CELL && py >= L.gridY && py < L.gridY + BAG_ROWS * CELL) {
    return { row: Math.floor((py - L.gridY) / CELL), col: Math.floor((px - L.gridX) / CELL) };
  }
  if (px >= L.beltX && px < L.beltX + BELT_SIZE * CELL && py >= L.beltY && py < L.beltY + CELL) {
    return { row: BAG_ROWS, col: Math.floor((px - L.beltX) / CELL) };
  }
  return null;
}

export function drawBag(ctx, viewW, sprites, inv, message, weaponId, help = 'H:USE  N:MOVE  I:CLOSE') {
  const L = bagLayout(viewW);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, viewW, VIEW_H);
  ctx.fillStyle = '#c8a050';
  ctx.fillRect(L.x - 2, L.y - 2, L.w + 4, L.h + 4);
  ctx.fillStyle = '#3a2614';
  ctx.fillRect(L.x, L.y, L.w, L.h);
  ctx.fillStyle = '#2a1a0c';
  ctx.fillRect(L.x + 2, L.y + 2, L.w - 4, 11);
  drawText(ctx, 'BACKPACK', L.x + 6, L.y + 5, '#f8d838');
  const held = WEAPONS[weaponId] || WEAPONS.ears;
  const hand = `${held.short} ${held.damage}`;
  drawText(ctx, hand, L.x + L.w - textWidth(hand) - 6, L.y + 5, '#ffb080');

  const c = inv.cursor;
  for (let row = 0; row < BAG_ROWS; row++) {
    for (let col = 0; col < BAG_COLS; col++) {
      drawSlot(ctx, sprites, L.gridX + col * CELL, L.gridY + row * CELL, inv.bag[row * BAG_COLS + col], {
        highlight: c.row === row && c.col === col,
      });
    }
  }
  drawText(ctx, 'BELT', L.gridX, L.beltY + 6, '#c8a050');
  for (let i = 0; i < BELT_SIZE; i++) {
    drawSlot(ctx, sprites, L.beltX + i * CELL, L.beltY, inv.belt[i], {
      highlight: c.row === BAG_ROWS && c.col === i,
      label: String(i + 1),
    });
  }

  // item carried on the cursor
  const cx = c.row === BAG_ROWS ? L.beltX + c.col * CELL : L.gridX + c.col * CELL;
  const cy = c.row === BAG_ROWS ? L.beltY : L.gridY + c.row * CELL;
  if (inv.held) drawItem(ctx, sprites, inv.held, cx + 5, cy - 6);

  // info line
  const shown = inv.held || inv.hovered();
  let info = 'EMPTY';
  if (shown) {
    const def = ITEMS[shown.id];
    info = def.name + (def.weapon ? ` DMG ${WEAPONS[def.weapon].damage}` : '') + (shown.count > 1 ? ` X${shown.count}` : '');
  }
  if (message) info = message;
  drawText(ctx, info, L.x + 6, L.beltY + CELL + 6, message ? '#ff9090' : '#ffffff');
  drawText(ctx, help, L.x + 6, L.beltY + CELL + 16, '#a8a8c0');
}
