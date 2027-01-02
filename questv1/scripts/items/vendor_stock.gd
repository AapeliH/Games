## Fixed vendor stock list (LOOT_AND_ECONOMY.md §7): v1 has no restock timer.
## Base item ids only; every id must exist in the ItemDatabase (boot-validated).
class_name VendorStock
extends Resource

@export var id: String = ""

## Base item ids the vendor sells, at base_value * vendor_markup.
@export var item_ids: PackedStringArray = PackedStringArray()


func has_item(base_id: String) -> bool:
	return base_id in item_ids