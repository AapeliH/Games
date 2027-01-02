## M5 HUD quick-item unit tests: quick-slot assignment/validation, LT/RT
## cycling with wrap-around, LB use (with auto-assign placeholder), failure
## feedback signals, save round-trip, UINavigator focus behaviour, and the
## mana_rejected feedback signal (UI_UX.md §3-§4).
extends GutTest

const ITEMS_DIR := "res://data/items/"

var _host: Node2D
var _stats: PlayerStats
var _inventory: InventoryService


func before_each() -> void:
	_host = Node2D.new()
	add_child_autofree(_host)
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	_host.add_child(stats)
	var slots := AttackSlots.new()
	slots.name = "AttackSlots"
	_host.add_child(slots)
	var equip := EquipmentLoadout.new()
	equip.name = "EquipmentLoadout"
	_host.add_child(equip)
	var inv := InventoryService.new()
	inv.name = "InventoryService"
	_host.add_child(inv)
	_stats = stats
	_inventory = inv


func _slot_of(item_id: String) -> int:
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == item_id:
			return i
	return -1


## Host whose inventory starts with NO starting loadout.
func _make_empty_inventory() -> InventoryService:
	var host := Node2D.new()
	add_child_autofree(host)
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	host.add_child(stats)
	var equip := EquipmentLoadout.new()
	equip.name = "EquipmentLoadout"
	host.add_child(equip)
	var inv := InventoryService.new()
	inv.name = "InventoryService"
	inv.starting_loadout = null
	host.add_child(inv)
	return inv


# ------------------------------------------------------------ quick slots

func test_quick_slots_default_empty() -> void:
	assert_eq(_inventory.quick_slots.size(), InventoryService.QUICK_SLOT_COUNT)
	for q: int in InventoryService.QUICK_SLOT_COUNT:
		assert_eq(_inventory.quick_slots[q], "", "quick slot %d must start empty" % q)
	assert_eq(_inventory.selected_quick, 0)


func test_assign_quick_validates() -> void:
	watch_signals(_inventory)
	assert_false(_inventory.assign_quick(InventoryService.QUICK_SLOT_COUNT, "minor_health_potion"),
		"out-of-range index must be rejected")
	assert_false(_inventory.assign_quick(-1, "minor_health_potion"))
	assert_false(_inventory.assign_quick(0, "iron_sword"), "non-consumable must be rejected")
	assert_false(_inventory.assign_quick(0, "no_such_item"), "unknown id must be rejected")
	assert_true(_inventory.assign_quick(0, "minor_health_potion"))
	assert_eq(_inventory.quick_slots[0], "minor_health_potion")
	assert_signal_emitted(_inventory, "quick_selection_changed")


func test_cycle_quick_wraps_both_directions() -> void:
	watch_signals(_inventory)
	_inventory.select_quick(0)
	_inventory.cycle_quick(-1)
	assert_eq(_inventory.selected_quick, InventoryService.QUICK_SLOT_COUNT - 1,
		"cycle back from 0 must wrap to the last slot")
	_inventory.cycle_quick(1)
	assert_eq(_inventory.selected_quick, 0, "cycle forward from last must wrap to 0")
	_inventory.cycle_quick(1)
	assert_eq(_inventory.selected_quick, 1)
	assert_signal_emitted(_inventory, "quick_selection_changed")


# ------------------------------------------------------------- LB use

func test_use_selected_quick_consumes_stack() -> void:
	assert_true(_inventory.assign_quick(0, "minor_health_potion"))
	var hp_slot := _slot_of("minor_health_potion")
	assert_ne(hp_slot, -1)
	var before_count: int = (_inventory.slots[hp_slot] as ItemInstance).count
	_stats.apply_damage(10)
	var damaged_health: float = _stats.health
	assert_lt(damaged_health, _stats.max_health(), "health must be damaged before use")
	watch_signals(_inventory)
	assert_true(_inventory.use_selected_quick(), "LB on a stocked slot must use it")
	assert_gt(_stats.health, damaged_health, "the potion must heal")
	var after: ItemInstance = _inventory.slots[hp_slot]
	if after != null:
		assert_eq(after.count, before_count - 1)
	assert_signal_emitted(_inventory, "item_used")


func test_use_selected_quick_auto_assigns_placeholder() -> void:
	# Unassigned quick slot falls back to the first stackable consumable.
	assert_true(_inventory.assign_quick(1, "minor_mana_potion"))
	assert_eq(_inventory.quick_slots[0], "")
	_stats.apply_damage(10)
	watch_signals(_inventory)
	assert_true(_inventory.use_selected_quick())
	assert_ne(_inventory.quick_slots[0], "", "placeholder must be auto-assigned")
	var definition := _inventory.item_database.get_item(_inventory.quick_slots[0])
	assert_true(definition.is_stackable())
	assert_gt(_stats.health, 0.0)
	assert_signal_emitted(_inventory, "quick_selection_changed")


func test_use_selected_quick_reports_empty_slot() -> void:
	var inv := _make_empty_inventory()
	watch_signals(inv)
	assert_false(inv.use_selected_quick())
	assert_signal_emitted_with_parameters(inv, "quick_use_failed", [0, "empty slot"])


func test_use_selected_quick_reports_none_left() -> void:
	_inventory.clear_quick(0)
	_inventory.assign_quick(0, "minor_health_potion")
	var hp_slot := _slot_of("minor_health_potion")
	while (_inventory.slots[hp_slot]) != null:
		assert_true(_inventory.use_consumable(hp_slot))
	assert_eq(_slot_of("minor_health_potion"), -1)
	watch_signals(_inventory)
	assert_false(_inventory.use_selected_quick())
	assert_signal_emitted_with_parameters(_inventory, "quick_use_failed", [0, "none left"])


# ---------------------------------------------------------- save round-trip

func test_quick_slots_survive_save_round_trip() -> void:
	assert_true(_inventory.assign_quick(0, "minor_health_potion"))
	assert_true(_inventory.assign_quick(2, "mana_potion"))
	_inventory.select_quick(2)
	var data: Dictionary = _inventory.to_dict()
	var inv := _make_empty_inventory()
	inv.from_dict(data)
	assert_eq(inv.quick_slots[0], "minor_health_potion")
	assert_eq(inv.quick_slots[2], "mana_potion")
	assert_eq(inv.quick_slots[1], "")
	assert_eq(inv.selected_quick, 2)


# ----------------------------------------------------------- UINavigator

func test_uinavigator_focus_select_and_clamp() -> void:
	var nav := UINavigator.new()
	nav.name = "UINavigator"
	add_child_autofree(nav)
	watch_signals(nav)
	nav.set_focus_count(4)
	assert_eq(nav.focus_count, 4)
	assert_eq(nav.selected, 0)
	assert_true(nav.select(2))
	assert_eq(nav.selected, 2)
	assert_false(nav.select(9), "out-of-range select must be rejected")
	nav.set_focus_count(2)
	assert_eq(nav.selected, 1, "shrinking focus must clamp the selection")
	assert_signal_emitted(nav, "selection_changed")


func test_uinavigator_cycle_wraps_and_confirms() -> void:
	var nav := UINavigator.new()
	nav.name = "UINavigator"
	add_child_autofree(nav)
	watch_signals(nav)
	nav.set_focus_count(InventoryService.QUICK_SLOT_COUNT)
	nav.cycle(-1)
	assert_eq(nav.selected, InventoryService.QUICK_SLOT_COUNT - 1)
	nav.cycle(1)
	assert_eq(nav.selected, 0)
	nav.confirm_selected()
	assert_signal_emitted_with_parameters(nav, "confirmed", [0])
	assert_signal_emitted(nav, "selection_changed")


func test_uinavigator_ignores_input_without_focus() -> void:
	var nav := UINavigator.new()
	nav.name = "UINavigator"
	add_child_autofree(nav)
	watch_signals(nav)
	nav.confirm_selected()
	assert_signal_not_emitted(nav, "confirmed", "confirm with no focus count is a no-op")


# ----------------------------------------------------------- mana feedback

func test_spend_mana_rejects_and_signals() -> void:
	_stats.spend_mana(int(_stats.mana))
	var mana_before: float = _stats.mana
	watch_signals(_stats)
	assert_false(_stats.spend_mana(1), "overspend must be rejected")
	assert_eq(_stats.mana, mana_before, "rejected spend must not change mana")
	assert_signal_emitted_with_parameters(_stats, "mana_rejected", [1])