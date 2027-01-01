## Affix registry (LOOT_AND_ECONOMY.md §3). Maps affix IDs onto stats that
## already exist in STATS_AND_DAMAGE.md — no new stats are introduced here.
## Roll ranges and drop-time pool filtering are M6; M4 only needs the stat
## mapping, type (flat/percent), and allowed equipment pools for validation
## and equip/unequip wiring.
class_name AffixRegistry
extends RefCounted

enum Pool { WEAPON, ARMOR }
enum Type { FLAT, PERCENT }

## id -> {type, pools}
## All affixes are applied as flat modifiers: affix values are already raw
## stat deltas (fractions for *_pct stats), and percent modifiers would be
## no-ops on the zero-based attack_power_pct / move_speed_pct base stats.
## The Type enum stays for future roll-time semantics (M6).
const AFFIXES: Dictionary = {
	"max_health": {"type": Type.FLAT, "pools": [Pool.WEAPON, Pool.ARMOR]},
	"max_mana": {"type": Type.FLAT, "pools": [Pool.WEAPON, Pool.ARMOR]},
	"defense": {"type": Type.FLAT, "pools": [Pool.ARMOR]},
	"attack_power_pct": {"type": Type.FLAT, "pools": [Pool.WEAPON]},
	"block_reduction_pct": {"type": Type.FLAT, "pools": [Pool.ARMOR]},
	"crit_chance": {"type": Type.FLAT, "pools": [Pool.WEAPON]},
	"crit_mult": {"type": Type.FLAT, "pools": [Pool.WEAPON]},
	"move_speed_pct": {"type": Type.FLAT, "pools": [Pool.ARMOR]},
}


static func has_affix(affix_id: String) -> bool:
	return AFFIXES.has(affix_id)


static func get_affix(affix_id: String) -> Dictionary:
	return AFFIXES.get(affix_id, {})


## `category` is ItemDefinition.Category; weapons and spells both map to the
## WEAPON pool (LOOT_AND_ECONOMY.md §4: attack slots accept weapons AND spells).
static func pool_for_category(category: int) -> int:
	if category == ItemDefinition.Category.WEAPON or category == ItemDefinition.Category.SPELL:
		return Pool.WEAPON
	if category == ItemDefinition.Category.ARMOR:
		return Pool.ARMOR
	return -1


static func affix_allowed_on(affix_id: String, category: int) -> bool:
	var affix := get_affix(affix_id)
	if affix.is_empty():
		return false
	var pool := pool_for_category(category)
	return pool in affix["pools"]


## Affixes on an item may not repeat (LOOT_AND_ECONOMY.md §3).
static func is_valid_affix_list(affixes: Array) -> bool:
	var seen: Array = []
	for affix: Dictionary in affixes:
		var affix_id: String = str(affix.get("id", ""))
		if not has_affix(affix_id) or affix_id in seen:
			return false
		seen.append(affix_id)
	return true