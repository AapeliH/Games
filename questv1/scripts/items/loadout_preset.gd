## Declarative starting equipment: which base items are equipped in which
## slots, and which consumables start in the inventory. Referenced by
## EquipmentLoadout / InventoryService so v1 starting gear is content data,
## not code (LOOT_AND_ECONOMY.md §8).
class_name LoadoutPreset
extends Resource

@export var id: String = ""
@export var attack_1_id: String = ""
@export var attack_2_id: String = ""
@export var armor_id: String = ""

## Consumables to seed the inventory with, paired by index.
@export var item_ids: Array[String] = []
@export var item_counts: Array[int] = []