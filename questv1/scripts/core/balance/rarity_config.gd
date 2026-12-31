## Loot rarity and drop-roll configuration (LOOT_AND_ECONOMY.md §2, §10).
class_name RarityConfig
extends Resource

# Drop sources table (§10)
@export var item_chance_regular_enemy: float = 0.25
@export var item_chance_chest: float = 1.0
@export var magic_chance_regular_enemy: float = 0.20
@export var magic_chance_chest: float = 0.40

# Magic items roll 1-3 affixes (confirmed rule)
@export var magic_affix_min: int = 1
@export var magic_affix_max: int = 3

# PROPOSED weights for rolling 1/2/3 affixes on a magic item.
# Not specified in the design docs — reversible placeholder, recorded in PROJECT_STATUS.md.
@export var affix_count_weights: PackedInt32Array = [50, 35, 15]