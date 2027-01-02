## Tunable economy constants (LOOT_AND_ECONOMY.md §6, §7).
class_name EconomyBalance
extends Resource

@export var rarity_multiplier_common: float = 1.0
@export var rarity_multiplier_magic: float = 1.5
@export var sell_rate: float = 0.25
@export var vendor_markup: float = 1.15

## World pickups expire after this many seconds (LOOT_AND_ECONOMY.md §12).
@export var pickup_expire_sec: float = 60.0