## Stash UI (M7, LOOT_AND_ECONOMY.md §7): a TradePanel with two sections —
## the stash contents (confirm to withdraw into an empty bag slot) and the
## player's bag (confirm to deposit into the stash). State persists through
## SaveService under the "stash" key whenever the panel closes.
class_name StashPanel
extends TradePanel

var stash: StashService
var _inventory: InventoryService
## Parallel data for confirmation: stash rows first, bag rows after.
var _stash_indices: Array[int] = []
var _bag_slots: Array[int] = []


func setup(p_inventory: InventoryService) -> void:
	_inventory = p_inventory
	if stash == null:
		stash = StashService.new()
	stash.set_inventory(p_inventory)
	_load_persisted()
	if _inventory != null and not _inventory.inventory_changed.is_connected(_on_inventory_changed):
		_inventory.inventory_changed.connect(_on_inventory_changed)


func _populate() -> void:
	if _title_label != null:
		_title_label.text = "Stash"
	sections.clear()
	section_rows.clear()
	_stash_indices.clear()
	_bag_slots.clear()
	var stash_labels: Array[String] = []
	var bag_labels: Array[String] = []
	if stash != null and _inventory != null and _inventory.item_database != null:
		for i: int in stash.items.size():
			var instance: ItemInstance = stash.items[i]
			var definition: ItemDefinition = _inventory.item_database.get_item(instance.base_id)
			var name_text: String = definition.display_name if definition != null else instance.base_id
			var count_text: String = " x%d" % instance.count if instance.count > 1 else ""
			stash_labels.append("%s%s" % [name_text, count_text])
			_stash_indices.append(i)
		for slot: int in _inventory.slots.size():
			var instance2: ItemInstance = _inventory.slots[slot]
			if instance2 == null:
				continue
			var definition2: ItemDefinition = _inventory.item_database.get_item(instance2.base_id)
			var name_text2: String = definition2.display_name if definition2 != null else instance2.base_id
			var count_text2: String = " x%d" % instance2.count if instance2.count > 1 else ""
			bag_labels.append("%s%s" % [name_text2, count_text2])
			_bag_slots.append(slot)
	sections.append("Stash")
	section_rows.append(stash_labels)
	sections.append("Your items")
	section_rows.append(bag_labels)
	set_info_text("Stash: %d item(s)" % stash.items.size() if stash != null else "")


func _activate(index: int) -> void:
	if stash == null or _inventory == null:
		return
	if index < _stash_indices.size():
		# Atomic: only succeeds into an empty slot, no transfer if full.
		stash.withdraw_to_slot(_first_empty_slot())
	elif index - _stash_indices.size() < _bag_slots.size():
		stash.deposit_from_slot(_bag_slots[index - _stash_indices.size()])
	_refresh_in_place()


func _on_closed() -> void:
	_persist()


func _on_inventory_changed() -> void:
	if is_open():
		_refresh_in_place()


func _first_empty_slot() -> int:
	for slot: int in _inventory.slots.size():
		if _inventory.slots[slot] == null:
			return slot
	return -1


func _load_persisted() -> void:
	if stash == null:
		return
	var state: Dictionary = SaveService.load_game()
	var data: Variant = state.get("stash", null)
	if data is Dictionary:
		stash.from_dict(data)


func _persist() -> void:
	if stash == null:
		return
	var state: Dictionary = SaveService.load_game()
	state["stash"] = stash.to_dict()
	SaveService.save_game(state)


func _refresh_in_place() -> void:
	var keep := selected
	_populate()
	_rebuild_rows()
	selected = clampi(keep, 0, maxi(0, _row_nodes.size() - 1))
	_update_highlight()