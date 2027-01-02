## Unlimited city stash (LOOT_AND_ECONOMY.md §8). Move semantics only:
## deposit hands an instance over and it leaves the caller's hands; withdraw
## hands one over and removes it from the stash. Transfers can never create
## or delete duplicates. No gold storage in v1.
class_name StashService
extends RefCounted

## Array of ItemInstance; unlimited capacity.
var items: Array = []

## Injected lazily by whoever owns the stash panel; kept nullable so headless
## tests can use deposit/withdraw directly.
var _inventory: InventoryService


func set_inventory(p_inventory: InventoryService) -> void:
	_inventory = p_inventory


func deposit(instance: ItemInstance) -> void:
	if instance != null:
		items.append(instance)


## Returns the most recently deposited instance, or null when empty.
## The instance is REMOVED from the stash.
func withdraw() -> ItemInstance:
	if items.is_empty():
		return null
	return items.pop_back()


## Moves an instance from the inventory into the stash. The slot is cleared
## first, so a transfer can never duplicate. Returns false for empty slots.
func deposit_from_slot(slot: int) -> bool:
	if _inventory_ref() == null:
		return false
	var instance: ItemInstance = _inventory_ref().take_from_slot(slot)
	if instance == null:
		return false
	deposit(instance)
	return true


## Withdraws into a specific inventory slot. Allowed only into an EMPTY slot
## (stack merging via the normal pickup path keeps semantics unambiguous).
## Returns false and leaves the stash unchanged when the slot is occupied or
## out of range.
func withdraw_to_slot(slot: int) -> bool:
	var inventory := _inventory_ref()
	if inventory == null:
		return false
	if slot < 0 or slot >= inventory.slots.size():
		return false
	if items.is_empty():
		return false
	if inventory.slots[slot] != null:
		return false
	var instance: ItemInstance = withdraw()
	inventory.slots[slot] = instance
	inventory.inventory_changed.emit()
	return true


func _inventory_ref() -> InventoryService:
	return _inventory


func to_dict() -> Dictionary:
	var item_dicts: Array = []
	for instance: ItemInstance in items:
		item_dicts.append(ItemInstance.to_dict(instance))
	return {"items": item_dicts}


func from_dict(data: Dictionary) -> void:
	items.clear()
	for raw: Variant in data.get("items", []):
		if raw is Dictionary:
			items.append(ItemInstance.from_dict(raw))