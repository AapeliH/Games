# Stats and Damage

Status: **Proposed starting point.** All numeric values are placeholders to be tuned, not final design.

## 1. Purpose
Defines the single source of truth for character/enemy statistics and all damage resolution.
Combat, equipment, progression, and UI read from this system. No other system calculates damage.

## 2. Stat list (v1)

| Stat | Field | Base | Notes |
|---|---|---|---|
| Health | `max_health`, `health` | 100 / 100 | |
| Mana | `max_mana`, `mana` | 50 / 50 | |
| Mana regen | `mana_regen_per_sec` | 2.0 | After `mana_regen_delay` = 3.0s |
| Attack power | `attack_power_pct` | 0.0 | Percent bonus to all damage |
| Defense | `defense` | 0 | Input to damage formula |
| Block reduction | `block_reduction_pct` | 0.50 | Base block value; gear modifies |
| Crit chance | `crit_chance` | 0.05 | |
| Crit multiplier | `crit_mult` | 1.5 | |
| Move speed | `move_speed_pct` | 0.0 | |

No stamina. No resistances in v1 (field exists for future). No skill tree (future).

## 3. Stat engine rules

1. Stats are **never mutated directly** by equipment, buffs, or UI.
2. Resolution: `final = (base + sum_flat) * (1 + sum_percent)`, cached after change.
3. One owner: `player_stats.gd`. Enemies use the same `StatEngine`.
4. Modifier sources in v1: base stats, level growth, equipment. (Buffs/status effects: future.)
5. Every consumer reads the resolved value; nothing writes to it.
6. Recompute triggers: equip/unequip, level up, stat-affecting status effect, load save.

## 4. Damage formula

```
raw          = attack.base_damage * (1 + attacker.attack_power_pct)
after_defense = raw * (100 / (100 + max(0, defender.defense)))
if attack.blockable and defender.is_blocking and defender.can_block:
    after_block = after_defense * (1 - clamp(defender.block_reduction_pct, 0, BLOCK_CAP))
else:
    after_block = after_defense
if rand < attacker.crit_chance:
    after_block *= attacker.crit_mult
final = max(MIN_DAMAGE, round(after_block))
```

Constants live in `combat_balance.tres`: `DEFENSE_K = 100`, `BLOCK_CAP = 0.75`, `MIN_DAMAGE = 1`, `POST_HIT_INVULN = 0.25`.

### Resolution order
`attack_power` → `defense` → `block` → `crit` → floor.

Order is deliberate: blocking reduces pre-crit damage, so a blocked critical still hurts but never trivialises defence.

## 5. Blocking

**Confirmed:** hold B/Circle to block. Base reduction **50%**. Gear can change this value.

- `block_reduction_pct` is a player stat with base `0.50`.
- Equipment contributes via the same modifier system (`+0.05` etc.).
- Clamp: `0.0` floor, `BLOCK_CAP = 0.75` ceiling (tunable).
- Attacks marked `unblockable` ignore block entirely.
- Block state rules (approved):
  - Movement slowed to **40%** speed.
  - Cancels any in-progress attack.
  - Ground only; no airborne blocking.
  - Cannot attack while blocking; releasing block re-enables attacks immediately.

## 6. Attack lifecycle

States: `idle → startup → active → recovery → done`.

- Cooldown starts at **activation** (start of startup), not on hit.
- Mana deducted at **activation**.
- **No mana refund** if interrupted (v1 rule).
- Hit registration: each attack instance tracks hit targets; one hit per attack per target unless the attack definition explicitly declares multi-hit.
- After being hit, a target gains `POST_HIT_INVULN = 0.25s` invulnerability to prevent stun-locking.

## 7. Knockback and hit reaction

- Attacks may define `knockback_x`, `knockback_y`, `hitstun_duration`.
- Default hit reaction: brief flash + hitstun. No i-frames beyond `POST_HIT_INVULN`.
- Knockback applied as velocity impulse, respecting level collision.

## 8. Level-up growth (replaces skill tree for v1)

| Level | XP to next | Per-level gain |
|---|---|---|
| 1→2 | 100 | +10 max_health |
| 2→3 | 200 | +10 max_health |
| ... | 100 × current_level | +5 max_mana |
| N→N+1 | 100 × N | +1 `attack_power_pct` |

- Level cap v1: **10**.
- Level up fully restores health and mana.
- Skill tree deferred; may later become simple stat purchases.

## 9. Tuning constants file

`combat_balance.tres` holds: `DEFENSE_K`, `BLOCK_CAP`, `MIN_DAMAGE`, `POST_HIT_INVULN`,
`BLOCK_MOVEMENT_MULTIPLIER = 0.40`, `BLOCK_MOVEMENT_MULTIPLIER` typo corrected to
`BLOCK_MOVE_SPEED_MULTIPLIER = 0.40`, `MANA_REGEN_PER_SEC = 2.0`, `MANA_REGEN_DELAY = 3.0`,
`LEVEL_XP_BASE = 100`, `LEVEL_HEALTH_GAIN = 10`, `LEVEL_MANA_GAIN = 5`,
`LEVEL_ATTACK_GAIN = 0.01`, `LEVEL_CAP = 10`.

Tuning must not require code changes. All constants in one place.

## 10. Test requirements

- Base block reduces a 100-damage hit to 50 (no gear).
- With `+0.10` block gear, the same hit becomes 40.
- `BLOCK_CAP` is enforced (gear cannot exceed cap).
- `unblockable` attacks ignore block.
- Physical attacks never deduct mana; spells always deduct on activation.
- Crit applies after block and is floored to `MIN_DAMAGE`.
- Equipment changes recompute stats and update HUD within one frame.
- Level up restores health/mana and applies gains.
- No system outside the Stat Engine computes or writes stats.