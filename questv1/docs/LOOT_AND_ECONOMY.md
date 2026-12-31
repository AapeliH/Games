# Loot and Economy

Status: **Proposed starting point.** Base item stats, drop rates, and values are placeholders
marked as such and intended to be tuned. Structure is what matters, not the numbers.

## 1. Confirmed scope

- **Two rarity tiers only: Common and Magic.**
- Magic items carry randomized stat affixes.
- Gold is the single currency.
- Loot is auto-picked-up on contact.
- One vendor NPC in the city plaza, separate from the two quest givers.
- Equipment slots: **Attack 1**, **Attack 2**, **Armor**.

**Explicitly out of scope for v1:** sockets, runes, runewords, sets, uniques, identification,
crafting, durability, repair, item-level gating, stat respec, magic find, stash tabs.

## 2. Rarity tiers

| Tier | Affixes | Visual | Drop share |
|---|---|---|---|
| Common | none | white icon/border | ~80% |
| Magic | 1–3 | blue icon/border | ~20% |

Rarity affects affixes and gold value only. It does not affect base stats.

## 3. Stat affixes

Affixes map onto stats that already exist in `STATS_AND_DAMAGE.md`. **No new stats are
introduced by this document.**

| Affix ID | Type | Roll range | Pools |
|---|---|---|---|
| `max_health` | flat | +8 to +20 | weapon, armor |
| `max_mana` | flat | +5 to +15 | weapon, armor |
| `defense` | flat | +2 to +6 | armor |
| `attack_power_pct` | percent | +3% to +8% | weapon |
| `block_reduction_pct` | percent | +2% to +6% | armor |
| `crit_chance` | percent | +1% to +4% | weapon |
| `crit_mult` | percent | +5% to +12% | weapon |
| `crit_mult` as flat multiplier | — | — | — |
| `move_speed_pct` | percent | +2% to +5% | armor |

Magic item affix count is rolled at creation: 1 affix (40%), 2 affixes (35%), 3 affixes (25%).
Each affix rolls once; no affix may repeat on the same item.

## 4. Equipment slots

| Slot | Accepts | Notes |
|---|---|---|
| Attack 1 | weapon, spell | Provides the attack bound to X |
| Attack 2 | weapon, spell | Provides the attack bound to Y |
| Armor | armor | Contributes defense and block |

- A weapon item references exactly one physical `AttackDefinition` (no mana cost).
- A spell item references exactly one spell `AttackDefinition` (mana cost).
- Armor equips into a single slot. No shield, ring, or accessory slots in v1.
- Equipping swaps items; the previous item returns to inventory.
- If inventory is full when swapping, the swap is rejected with feedback (no silent deletion).

## 5. Base items for the vertical slice

### Weapons (physical, no mana)

| ID | Name | Attack | Cooldown | Value |
|---|---|---|---|---|
| `iron_sword` | Iron Sword | 8 | 0.45s | 40 |
| `steel_axe` | Steel Axe | 16 | 0.90s | 90 |
| `hunting_bow` | Hunting Bow | 6 | 0.60s | 60 |

### Spells (consume mana)

| ID | Name | Attack | Mana | Cooldown | Value |
|---|---|---|---|---|---|
| `firebolt` | Firebolt | 14 | 8 | 0.80s | 70 |
| `frost_nova` | Frost Nova | 20 | 18 | 2.50s | 140 |

### Armor

| ID | Name | Defense | Block | Value |
|---|---|---|---|---|
| `leather_armor` | Leather Armor | 4 | +3% | 50 |
| `chain_mail` | Chain Mail | 10 | +5% | 120 |
| `tower_plate` | Tower Plate | 18 | +8% | 220 |

### Consumables

| ID | Name | Effect | Stack | Value |
|---|---|---|---|---|
| `minor_health_potion` | Minor Health Potion | +40 health | 20 | 15 |
| `minor_mana_potion` | Minor Mana Potion | +25 mana | 20 | 15 |
| `health_potion` | Health Potion | +100 health | 20 | 40 |
| `mana_potion` | Mana Potion | +60 mana | 20 | 40 |

### Starting loadout

- Attack 1: `iron_sword` (equipped)
- Attack 2: `firebolt` (equipped)
- Armor: `leather_armor` (equipped)
- Inventory: 2× `minor_health_potion`, 1× `minor_mana_potion`
- Gold: 25

This deliberately demonstrates a mixed physical + spell loadout from the first minute.

## 6. Item value and selling

```
item_value = base_value * rarity_multiplier        // common 1.0, magic 1.5
sell_price = round(item_value * SELL_RATE)         // SELL_RATE = 0.25
buy_price  = vendor_listing.price
```

All constants live in `economy_balance.tres`: `RARITY_MULTIPLIER_COMMON`, `RARITY_MULTIPLIER_MAGIC`,
`SELL_RATE`, `VENDOR_RESTOCK_INTERVAL` (none in v1 — stock is fixed).

## 7. Vendor

**Confirmed:** the vendor is a third NPC in the city plaza, distinct from the two quest givers.

- Fixed stock list, no restock timer in v1.
- Buy at listed price. Sell any inventory item at `sell_price`.
- Vendor sells: the six base items above plus all four consumables, at `base_value * 1.15`.
- Vendor does not buy quest items.
- Vendor UI is controller-navigable: browse stock, browse inventory, confirm, cancel.
- Vendor UI reuses the inventory panel; it is a mode of the same screen, not a second screen.

## 8. Stash

- One chest in the city, unlimited capacity, no cost.
- Purpose: offload gear without losing gold value.
- Implementation: same panel as the inventory, different container owner.
- No gold storage in v1.

## 9. Inventory rules

- **Proposed capacity: 20 slots.** Slot-based, no grid rotation, auto-stack consumables by ID.
- Gold does not consume inventory slots.
- Equipped items are not stored in the inventory.
- Full inventory: new pickups are rejected with feedback and the item stays on the ground.
- Auto-pickup on contact applies to gold, consumables, weapons, spells, and armor.
- Picking up a duplicate consumable stacks it if capacity allows.

## 10. Drop sources

| Source | Item chance | Magic chance | Notes |
|---|---|---|---|
| Regular enemy | 25% | 20% of drops | Loot table per enemy |
| Chest / container | 100% | 40% of drops | One item per chest, single-open |
| Quest reward | 100% | per quest | Explicit item ID, not random |
| Boss (deferred) | 100% | 100% | Not in v1 slice |

Drop resolution order: roll item presence → roll rarity → roll affix count → roll each affix →
create item instance → place in world as pickup.

## 11. Item instance schema

```json
{
  "uid": "a7f3c1",
  "base_id": "iron_sword",
  "rarity": "magic",
  "affixes": [
    {"id": "attack_power_pct", "value": 0.05},
    {"id": "max_mana", "value": 9}
  ],
  "value": 60,
  "level_req": 1
}
```

- `uid` is generated at creation and preserved through save/load so stacks and equipment survive.
- `level_req` exists as a field but v1 uses `1` for everything. Level gating is future work.
- `value` is computed at creation and cached; it is not recalculated from affixes at sell time.

## 12. Auto-pickup behavior

- Contact with a pickup triggers collection if inventory has space.
- No button press required.
- Gold and consumables collect instantly.
- Gear collects instantly and appears in inventory; a toast/label shows the item name and rarity colour.
- If inventory is full, the pickup is not consumed and remains in the world.
- Pickups expire after `PICKUP_EXPIRE_SEC = 60` to prevent world clutter across revisits.
  - Exception: quest items and boss drops do not expire.

## 13. Validation rules

Boot-time validation must fail loudly on:
- An item referencing a non-existent `AttackDefinition`.
- An affix ID not present in the affix registry.
- An affix applied to a category outside its declared pool.
- A vendor listing referencing a non-existent item.
- A quest reward referencing a non-existent item.
- Duplicate base item IDs.

## 14. Test requirements

- Equipping a weapon changes the attack bound to its slot; equipping a spell does the same.
- Physical weapon attacks never deduct mana. Spell attacks deduct their configured cost.
- Magic item affixes are applied to stats and removed correctly on unequip.
- `block_reduction_pct` from armor contributes to the player block stat and respects `BLOCK_CAP = 0.75`.
- Inventory rejects items when full, and the world pickup is not consumed.
- Consumables stack by ID and decrement on use; empty slots are inactive.
- Quick-item assignment and use round-trip correctly through LB/LT/RT.
- Selling removes the item and adds the correct gold; buying deducts gold and adds the item.
- Stash transfer moves items without creating or deleting duplicates.
- Save/load round-trip preserves inventory, equipment, quick slots, and gold exactly.
- Auto-pickup collects on contact and respects inventory capacity.
- Drop generation never produces an item with an invalid affix or category mismatch.