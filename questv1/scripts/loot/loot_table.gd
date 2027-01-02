## Drop table (LOOT_AND_ECONOMY.md §10). Which items CAN drop from a source,
## with relative weights. The chance that ANY item drops at all, and the magic
## share, live in RarityConfig — not here.
class_name LootTable
extends Resource

enum Source { ENEMY, CHEST }

@export var id: String = ""

## ENEMY tables use RarityConfig.item_chance_regular_enemy /
## magic_chance_regular_enemy; CHEST tables use the *_chest fields.
@export var drop_source: Source = Source.ENEMY

## Array of {"item_id": String, "weight": int}. Weights are relative; only
## item ids that exist in the ItemDatabase may appear (boot validation).
@export var entries: Array = []