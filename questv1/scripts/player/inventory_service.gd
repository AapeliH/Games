## Slot-based inventory (LOOT_AND_ECONOMY.md §9): 20 slots, consumables
## auto-stack by base ID, equipped items are NOT stored here, and a full
## inventory rejects pickups with feedback instead of deleting anything.
## Owns the ItemDatabase and coordinates equipping through EquipmentLoadout
## (swap-back always fits because the source slot is vacated).
class_name InventoryService
extends Node

signal inventory_changed
signal pickup_rejected(reason: String)
signal item_used(slot: int, instance: ItemInstance)
signal quick_selection_changed(index: int)
signal quick_use_failed(index: int, reason: String)

const SLOT_COUNT := 20
## HUD quick-item bar (UI_UX.md §4): four slots, LB uses, LT/RT cycle.
const QUICK_SLOT_COUNT := 4

## Applied once in _ready when starting fresh (LOOT_AND_ECONOMY.md §8).
@export var starting_loadout: LoadoutPreset = preload("res://data/items/starting_loadout.tres")

## slots[i] is an ItemInstance or null.
var slots: Array = []
## quick_slots[i] is a consumable base id or "" when unassigned.
var quick_slots: Array[String] = []
var selected_quick := 0
var item_database: ItemDatabase
var equipment: EquipmentLoadout
var stats: PlayerStats


func _ready() -> void:
	slots.clear()
	for _i: int in SLOT_COUNT:
		slots.append(null)
	quick_slots.clear()
	for _q: int in QUICK_SLOT_COUNT:
		quick_slots.append("")
	selected_quick = 0
	item_database = ItemDatabase.new()
	item_database.name = "ItemDatabase"
	add_child(item_database)
	equipment = get_node_or_null(^"../EquipmentLoadout") as EquipmentLoadout
	stats = get_node_or_null(^"../PlayerStats") as PlayerStats
	if equipment == null:
		push_error("InventoryService: missing sibling EquipmentLoadout")
	if stats == null:
		push_error("InventoryService: missing sibling PlayerStats")
	_apply_starting_loadout()


## Adds a stack/number of a base item. Returns false (with pickup_rejected)
## when it cannot fit completely; nothing changes on rejection.
func add_item(item_id: String, count: int = 1) -> bool:
	var definition := item_database.get_item(item_id)
	if definition == null:
		push_error("InventoryService: unknown item id '%s'" % item_id)
		return false
	if count <= 0:
		return false
	var instance := ItemInstance.new(
		_new_uid(), item_id, ItemInstance.RARITY_COMMON, [],
		definition.base_value, definition.level_req, count)
	return add_instance(instance)


## Places a ready instance (with its uid, affixes, value already resolved).
## Consumables merge into existing stacks; equipment takes fresh slots.
func add_instance(instance: ItemInstance) -> bool:
	var definition := item_database.get_item(instance.base_id)
	if definition == null:
		push_error("InventoryService: unknown base_id '%s' on instance %s" % [instance.base_id, instance.uid])
		return false
	if not _can_add(definition, instance.count):
		pickup_rejected.emit("inventory full")
		return false
	var remaining := instance.count
	if definition.is_stackable():
		for slot: int in SLOT_COUNT:
			if remaining <= 0:
				break
			var existing: ItemInstance = slots[slot]
			if existing == null or existing.base_id != instance.base_id:
				continue
			var room: int = definition.stack_max - existing.count
			var moved: int = mini(remaining, room)
			existing.count += moved
			remaining -= moved
	while remaining > 0:
		var free := _first_free_slot()
		var placed := mini(remaining, definition.stack_max if definition.is_stackable() else 1)
		var instance_copy := _copy_with_count(instance, placed)
		slots[free] = instance_copy
		remaining -= placed
	inventory_changed.emit()
	return true


## Consumes the item in `slot`: applies its effect, decrements the stack,
## and clears the slot when the stack empties.
func use_consumable(slot: int) -> bool:
	if slot < 0 or slot >= SLOT_COUNT or stats == null:
		return false
	var instance: ItemInstance = slots[slot]
	if instance == null:
		return false
	var definition := item_database.get_item(instance.base_id)
	if definition == null or not definition.is_stackable():
		return false
	match definition.consumable_effect:
		ItemDefinition.ConsumableEffect.HEALTH:
			stats.heal(float(definition.effect_value))
		ItemDefinition.ConsumableEffect.MANA:
			stats.restore_mana(float(definition.effect_value))
	instance.count -= 1
	if instance.count <= 0:
		slots[slot] = null
	item_used.emit(slot, instance)
	inventory_changed.emit()
	return true


## Equips the instance in `slot`. The replaced item (if any) swaps back into
## the same slot, so a swap can never be rejected for lack of space.
func equip_from_slot(slot: int) -> bool:
	if slot < 0 or slot >= SLOT_COUNT or equipment == null:
		return false
	var instance: ItemInstance = slots[slot]
	if instance == null:
		return false
	var definition := item_database.get_item(instance.base_id)
	var target := equipment.auto_slot_for(definition)
	if target == -1:
		equipment.equip_rejected.emit("no free equipment slot")
		return false
	var current: ItemInstance = equipment.equipped[target]
	slots[slot] = current # null when the slot was empty
	if equipment.equip(target, instance, definition):
		inventory_changed.emit()
		return true
	slots[slot] = instance # rollback; equip() rejects before mutating
	return false


## Assigns a stackable (consumable) base id to a quick slot. Invalid index or
## non-consumable items are rejected without changing anything.
func assign_quick(quick_index: int, item_id: String) -> bool:
	if quick_index < 0 or quick_index >= QUICK_SLOT_COUNT:
		return false
	var definition := item_database.get_item(item_id)
	if definition == null or not definition.is_stackable():
		return false
	quick_slots[quick_index] = item_id
	quick_selection_changed.emit(selected_quick)
	return true


## Clears a quick slot back to unassigned.
func clear_quick(quick_index: int) -> void:
	if quick_index < 0 or quick_index >= QUICK_SLOT_COUNT:
		return
	quick_slots[quick_index] = ""
	quick_selection_changed.emit(selected_quick)


## LT/RT cycling. Wraps around both directions (open question in UI_UX.md
## §4 — wrap-around chosen as the reversible placeholder; see PROJECT_STATUS).
func cycle_quick(direction: int) -> void:
	selected_quick = wrapi(selected_quick + direction, 0, QUICK_SLOT_COUNT)
	quick_selection_changed.emit(selected_quick)


func select_quick(index: int) -> void:
	if index < 0 or index >= QUICK_SLOT_COUNT:
		return
	selected_quick = index
	quick_selection_changed.emit(index)


## LB on the selected quick slot. Unassigned slots fall back to a reversible
## placeholder: the first stackable consumable found in the inventory is
## auto-assigned, then used (full assignment UI arrives with the inventory
## panel). Emits quick_use_failed("empty slot") when nothing can be used.
func use_selected_quick() -> bool:
	var item_id: String = quick_slots[selected_quick]
	if item_id.is_empty():
		item_id = _first_stackable_id()
		if item_id.is_empty():
			quick_use_failed.emit(selected_quick, "empty slot")
			return false
		quick_slots[selected_quick] = item_id
		quick_selection_changed.emit(selected_quick)
	for slot: int in SLOT_COUNT:
		var instance: ItemInstance = slots[slot]
		if instance != null and instance.base_id == item_id:
			if use_consumable(slot):
				return true
			break
	quick_use_failed.emit(selected_quick, "none left")
	return false


func _first_stackable_id() -> String:
	for slot: int in SLOT_COUNT:
		var instance: ItemInstance = slots[slot]
		if instance == null:
			continue
		var definition := item_database.get_item(instance.base_id)
		if definition != null and definition.is_stackable():
			return instance.base_id
	return ""


func free_slot_count() -> int:
	var free := 0
	for slot: int in SLOT_COUNT:
		if slots[slot] == null:
			free += 1
	return free


## Removes and returns the instance in `slot` (vendor selling, stash
## deposits). The slot becomes empty; the instance is handed over, never
## copied, so callers cannot duplicate it. Null for empty/invalid slots.
func take_from_slot(slot: int) -> ItemInstance:
	if slot < 0 or slot >= SLOT_COUNT:
		return null
	var instance: ItemInstance = slots[slot]
	if instance == null:
		return null
	slots[slot] = null
	inventory_changed.emit()
	return instance


## Save payload (§11 instances; SaveService wiring itself is deferred).
func to_dict() -> Dictionary:
	var slot_dicts: Array = []
	for slot: int in SLOT_COUNT:
		var instance: ItemInstance = slots[slot]
		slot_dicts.append(ItemInstance.to_dict(instance) if instance != null else null)
	var equip_dicts: Array = []
	if equipment != null:
		for slot: int in EquipmentLoadout.Slot.COUNT:
			var instance: ItemInstance = equipment.equipped[slot]
			equip_dicts.append(ItemInstance.to_dict(instance) if instance != null else null)
	return {
		"slots": slot_dicts,
		"equipment": equip_dicts,
		"quick_slots": quick_slots.duplicate(),
		"selected_quick": selected_quick,
	}


func from_dict(data: Dictionary) -> void:
	slots.clear()
	for _i: int in SLOT_COUNT:
		slots.append(null)
	var slot_dicts: Array = data.get("slots", [])
	for slot: int in mini(slot_dicts.size(), SLOT_COUNT):
		if slot_dicts[slot] is Dictionary:
			slots[slot] = ItemInstance.from_dict(slot_dicts[slot])
	if equipment != null:
		var equip_dicts: Array = data.get("equipment", [])
		for slot: int in mini(equip_dicts.size(), EquipmentLoadout.Slot.COUNT):
			if equip_dicts[slot] is Dictionary:
				var instance := ItemInstance.from_dict(equip_dicts[slot])
				var definition := item_database.get_item(instance.base_id)
				equipment.equip(slot, instance, definition)
	quick_slots.clear()
	for _q: int in QUICK_SLOT_COUNT:
		quick_slots.append("")
	var quick_dicts: Array = data.get("quick_slots", [])
	for q: int in mini(quick_dicts.size(), QUICK_SLOT_COUNT):
		quick_slots[q] = str(quick_dicts[q])
	selected_quick = clampi(int(data.get("selected_quick", 0)), 0, QUICK_SLOT_COUNT - 1)
	inventory_changed.emit()


func _apply_starting_loadout() -> void:
	if starting_loadout == null or equipment == null:
		return
	if free_slot_count() != SLOT_COUNT:
		return # inventory already populated (e.g. loaded save)
	for pair: Dictionary in [
		{"slot": EquipmentLoadout.Slot.ATTACK_1, "id": starting_loadout.attack_1_id},
		{"slot": EquipmentLoadout.Slot.ATTACK_2, "id": starting_loadout.attack_2_id},
		{"slot": EquipmentLoadout.Slot.ARMOR, "id": starting_loadout.armor_id},
	]:
		var item_id: String = str(pair["id"])
		if item_id.is_empty():
			continue
		var instance := ItemInstance.new(_new_uid(), item_id)
		var definition := item_database.get_item(item_id)
		if definition == null:
			push_error("InventoryService: loadout '%s' references unknown item '%s'" % [starting_loadout.id, item_id])
			continue
		equipment.equip(int(pair["slot"]), instance, definition)
	for i: int in starting_loadout.item_ids.size():
		var count := starting_loadout.item_counts[i] if i < starting_loadout.item_counts.size() else 1
		add_item(starting_loadout.item_ids[i], count)
	inventory_changed.emit()


func _can_add(definition: ItemDefinition, count: int) -> bool:
	if count <= 0:
		return true
	if not definition.is_stackable():
		return free_slot_count() >= count
	var capacity := 0
	for slot: int in SLOT_COUNT:
		var existing: ItemInstance = slots[slot]
		if existing == null:
			capacity += definition.stack_max
		elif existing.base_id == definition.id:
			capacity += maxi(0, definition.stack_max - existing.count)
	return capacity >= count


func _first_free_slot() -> int:
	for slot: int in SLOT_COUNT:
		if slots[slot] == null:
			return slot
	return -1


func _copy_with_count(instance: ItemInstance, count: int) -> ItemInstance:
	return ItemInstance.new(instance.uid, instance.base_id, instance.rarity,
		instance.affixes.duplicate(true), instance.value, instance.level_req, count)


func _new_uid() -> String:
	var game_rng := get_node_or_null(^"/root/GameRng")
	var rng: RandomNumberGenerator = game_rng.stream("items") if game_rng != null else null
	return ItemInstance.generate_uid(rng)
