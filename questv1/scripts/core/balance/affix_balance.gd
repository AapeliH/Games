## Tunable affix roll ranges (LOOT_AND_ECONOMY.md §3).
## Kept out of code so balance can change without touching the roller.
class_name AffixBalance
extends Resource

## affix_id -> Vector2(min, max). Flat affixes roll raw stat units;
## *_pct affixes roll fractions (e.g. 0.03..0.08), matching how affixes are
## applied as flat stat modifiers (see AffixRegistry).
@export var roll_ranges: Dictionary = {}


func has_range(affix_id: String) -> bool:
	return roll_ranges.has(affix_id)


func get_range(affix_id: String) -> Vector2:
	return roll_ranges.get(affix_id, Vector2.ZERO)