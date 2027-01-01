## M4 inventory/equipment unit tests: item database loading, starting
## loadout, stacking by base id, full-inventory rejection, consumable use,
## equip/unequip stat wiring, category rejection, affix modifiers, uid
## generation, and save round-trip (LOOT_AND_ECONOMY.md §11).
extends GutTest

const ITEMS_DIR := "res://data/items/"

var _host: Node2D
var _stats: PlayerStats
var _slots: AttackSlots
var _equipment: EquipmentLoadout
var _inventory: InventoryService


func before_each() -> void:
	_host = Node2D.new()
	add_child_autofree(_host)
	# Mirrors player.tscn child order: PlayerStats, AttackSlots,
	# EquipmentLoadout, InventoryService (names matter: siblings resolve by name).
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
	_slots = slots
	_equipment = equip
	_inventory = inv


func _slot_of(item_id: String) -> int:
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == item_id:
			return i
	return -1


# ------------------------------------------------------------ item database

func test_item_database_loads_v1_items() -> void:
	var db := ItemDatabase.new()
	db.name = "ItemDatabase"
	add_child_autofree(db)
	for item_id: String in [
		"iron_sword", "steel_axe", "hunting_bow", "firebolt", "frost_nova",
		"leather_armor", "chain_mail", "tower_plate",
		"minor_health_potion", "minor_mana_potion", "health_potion", "mana_potion",
	]:
		assert_true(db.has_item(item_id), "item '%s' must be defined" % item_id)
	assert_false(db.has_item("no_such_item"))
	assert_eq(db.get_item("no_such_item"), null)
	assert_eq(db.get_item("iron_sword").category, ItemDefinition.Category.WEAPON)
	assert_eq(db.get_item("firebolt").category, ItemDefinition.Category.SPELL)
	assert_eq(db.get_item("leather_armor").category, ItemDefinition.Category.ARMOR)
	assert_eq(db.get_item("minor_health_potion").category, ItemDefinition.Category.CONSUMABLE)
	assert_ne(db.get_item("iron_sword").attack, null, "weapons must carry an attack")
	assert_ne(db.get_item("firebolt").attack, null, "spells must carry an attack")


# --------------------------------------------------------- starting loadout

func test_starting_loadout_applies_on_ready() -> void:
	# iron_sword + firebolt equipped, leather_armor worn, potions stocked.
	var a1: ItemInstance = _equipment.equipped[EquipmentLoadout.Slot.ATTACK_1]
	var a2: ItemInstance = _equipment.equipped[EquipmentLoadout.Slot.ATTACK_2]
	var armor: ItemInstance = _equipment.equipped[EquipmentLoadout.Slot.ARMOR]
	assert_ne(a1, null, "ATTACK_1 must hold the starting weapon")
	assert_eq(a1.base_id, "iron_sword")
	assert_ne(a2, null)
	assert_eq(a2.base_id, "firebolt")
	assert_ne(armor, null)
	assert_eq(armor.base_id, "leather_armor")
	assert_ne(_slots.attack_in(EquipmentLoadout.Slot.ATTACK_1), null, "weapon must bind its attack")
	assert_ne(_slots.attack_in(EquipmentLoadout.Slot.ATTACK_2), null, "spell must bind its attack")
	assert_ne(_slot_of("minor_health_potion"), -1)


func test_starting_loadout_stocks_potions() -> void:
	var hp_slot := _slot_of("minor_health_potion")
	var mp_slot := _slot_of("minor_mana_potion")
	assert_gte(hp_slot, 0)
	assert_gte(mp_slot, 0)
	assert_ne(hp_slot, -1, "starting minor health potions must be stocked")
	assert_ne(mp_slot, -1, "starting minor mana potions must be stocked")
	var stack: ItemInstance = _inventory.slots[hp_slot]
	assert_eq(stack.count, 2)
	assert_eq((_inventory.slots[mp_slot] as ItemInstance).count, 1)
	assert_gte(hp_slot, 0)


# ----------------------------------------------------------- equip / armor

func test_armor_equip_wires_defense_and_block() -> void:
	var armor: ItemInstance = _equipment.equipped[EquipmentLoadout.Slot.ARMOR]
	var defense_worn := _stats.get_defense()
	var block_worn := _stats.get_block_reduction_pct()
	var returned: ItemInstance = _equipment.unequip(EquipmentLoadout.Slot.ARMOR)
	assert_ne(returned, null, "unequip must return the instance")
	assert_eq(_equipment.equipped[EquipmentLoadout.Slot.ARMOR], null)
	assert_lt(_stats.get_defense(), defense_worn, "unequip removes armor defense")
	assert_lt(_stats.get_block_reduction_pct(), block_worn, "unequip removes armor block")
	# Re-equip leather_armor: back to +4 defense and +0.03 block fraction.
	var def: ItemDefinition = _inventory.item_database.get_item("leather_armor")
	assert_true(_equipment.equip(EquipmentLoadout.Slot.ARMOR, armor, def))
	assert_true(absf(_stats.get_defense() - defense_worn) < 0.0001, "re-equipped armor restores defense")
	assert_true(absf(_stats.get_block_reduction_pct() - block_worn) < 0.0001, "re-equipped armor restores block")


func test_equip_rejects_wrong_category() -> void:
	var sword: ItemInstance = _equipment.equipped[EquipmentLoadout.Slot.ATTACK_1]
	var def: ItemDefinition = _inventory.item_database.get_item("iron_sword")
	watch_signals(_equipment)
	assert_false(_equipment.equip(EquipmentLoadout.Slot.ARMOR, sword, def), "weapon must not fit armor slot")
	assert_signal_emitted(_equipment, "equip_rejected")


func test_equip_from_slot_swaps_worn_armor() -> void:
	# Armor always maps to the ARMOR slot; the worn piece swaps into the slot.
	assert_true(_inventory.add_item("chain_mail"))
	var armor_slot := _slot_of("chain_mail")
	assert_gte(armor_slot, 0)
	var defense_before := _stats.get_defense()
	watch_signals(_equipment)
	assert_true(_inventory.equip_from_slot(armor_slot))
	assert_eq((_equipment.equipped[EquipmentLoadout.Slot.ARMOR] as ItemInstance).base_id, "chain_mail")
	assert_eq((_inventory.slots[armor_slot] as ItemInstance).base_id, "leather_armor", "swapped armor lands in the vacated slot")
	assert_gt(_stats.get_defense(), defense_before, "chain_mail (10) beats leather_armor (4)")
	assert_signal_emitted(_equipment, "equipment_changed")


func test_weapon_rejected_when_both_attack_slots_full() -> void:
	# Contract: weapons/spells need a FREE attack slot; iron_sword + firebolt
	# already occupy both, so a new weapon is rejected.
	assert_true(_inventory.add_item("steel_axe"))
	var axe_slot := _slot_of("steel_axe")
	assert_gte(axe_slot, 0)
	watch_signals(_equipment)
	assert_false(_inventory.equip_from_slot(axe_slot))
	assert_signal_emitted_with_parameters(_equipment, "equip_rejected", ["no free equipment slot"])
	assert_eq((_inventory.slots[axe_slot] as ItemInstance).base_id, "steel_axe", "rejection leaves the inventory untouched")


func test_magic_affix_adds_stat_modifier() -> void:
	var affixes: Array = [{"id": "attack_power_pct", "value": 0.1}]
	var inst := ItemInstance.new("test-uid", "iron_sword", ItemInstance.RARITY_MAGIC, affixes, 100, 1, 1)
	var def: ItemDefinition = _inventory.item_database.get_item("iron_sword")
	assert_true(_equipment.equip(EquipmentLoadout.Slot.ATTACK_1, inst, def))
	assert_true(absf(_stats.get_attack_power_pct() - 0.1) < 0.0001, "affix value applies as a flat modifier")
	_equipment.unequip(EquipmentLoadout.Slot.ATTACK_1)
	assert_true(absf(_stats.get_attack_power_pct()) < 0.0001, "unequip removes affix modifiers")


func test_equipping_potion_is_rejected() -> void:
	var potion_slot := _slot_of("minor_health_potion")
	assert_ne(potion_slot, -1)
	watch_signals(_equipment)
	assert_false(_inventory.equip_from_slot(potion_slot), "consumables have no equipment slot")
	assert_signal_emitted_with_parameters(_equipment, "equip_rejected", ["no free equipment slot"])


# -------------------------------------------------------------- inventory

func test_stacking_merges_by_base_id() -> void:
	assert_true(_inventory.add_item("minor_health_potion", 3))
	var hp_slot := _slot_of("minor_health_potion")
	assert_ne(hp_slot, -1)
	var stack: ItemInstance = _inventory.slots[hp_slot]
	assert_eq(stack.count, 5, "2 starting + 3 added must merge into one stack")
	var stack_count := 0
	for inst: Variant in _inventory.slots:
		var it: ItemInstance = inst
		if it != null and it.base_id == "minor_health_potion":
			stack_count += 1
	assert_eq(stack_count, 1, "stacking must not open a second slot")


func test_full_inventory_rejects_pickup() -> void:
	# 20 slots, 2 used by starting potion stacks -> fill 18 more with swords.
	while _inventory.free_slot_count() > 0:
		assert_true(_inventory.add_item("iron_sword"))
	assert_eq(_inventory.free_slot_count(), 0)
	watch_signals(_inventory)
	assert_false(_inventory.add_item("health_potion"), "no room and no stack -> rejected")
	assert_signal_emitted_with_parameters(_inventory, "pickup_rejected", ["inventory full"])
	assert_eq(_slot_of("health_potion"), -1, "rejected item must not appear anywhere")


func test_use_health_potion_heals_and_decrements() -> void:
	_stats.health = _stats.max_health() - 30.0
	var potion_slot := _slot_of("minor_health_potion")
	assert_ne(potion_slot, -1)
	watch_signals(_inventory)
	assert_true(_inventory.use_consumable(potion_slot))
	assert_eq(_stats.health, _stats.max_health(), "heal clamps to max")
	assert_eq((_inventory.slots[potion_slot] as ItemInstance).count, 1)
	assert_signal_emitted(_inventory, "item_used")
	assert_signal_emitted(_inventory, "inventory_changed")


func test_use_potion_clears_slot_at_zero() -> void:
	var potion_slot := _slot_of("minor_mana_potion")
	assert_gte(potion_slot, 0)
	assert_true(_inventory.use_consumable(potion_slot))
	assert_eq(_inventory.slots[potion_slot], null, "slot must clear when the stack empties")


# ------------------------------------------------------------- uid + save

func test_uid_generation() -> void:
	assert_ne(ItemInstance.generate_uid(null), "", "null rng falls back to counter")
	var game_rng := get_node_or_null(^"/root/GameRng")
	if game_rng != null:
		var rng: RandomNumberGenerator = game_rng.stream("test_items")
		var uid_a := ItemInstance.generate_uid(rng)
		var uid_b := ItemInstance.generate_uid(rng)
		assert_ne(uid_a, "")
		assert_ne(uid_b, "")
		assert_ne(uid_a, uid_b, "stream draws must differ")


func test_save_round_trip_preserves_inventory_and_equipment() -> void:
	assert_true(_inventory.add_item("chain_mail"))
	var data := _inventory.to_dict()
	var before_json := JSON.stringify(data)
	var restored_slots: Array = data["slots"] # plain dictionaries or null
	var restored_equipment: Array = data["equipment"]
	# Apply to a fresh host and compare.
	var host2 := Node2D.new()
	add_child_autofree(host2)
	var inv2 := InventoryService.new()
	inv2.name = "InventoryService"
	var stats2 := PlayerStats.new()
	stats2.name = "PlayerStats"
	host2.add_child(stats2)
	var slots2 := AttackSlots.new()
	slots2.name = "AttackSlots"
	host2.add_child(slots2)
	var equip2 := EquipmentLoadout.new()
	equip2.name = "EquipmentLoadout"
	host2.add_child(equip2)
	host2.add_child(inv2)
	inv2.from_dict(data)
	assert_eq(JSON.stringify(inv2.to_dict()), before_json, "re-serialization must be stable")
	for i: int in restored_slots.size():
		var a_dict: Variant = restored_slots[i]
		var b: ItemInstance = inv2.slots[i] if i < inv2.slots.size() else null
		if a_dict == null:
			assert_eq(b, null)
		else:
			assert_ne(b, null, "slot %d must survive the round trip" % i)
			assert_eq(ItemInstance.to_dict(b), a_dict, "slot %d payload must match" % i)
	for i: int in restored_equipment.size():
		var a_dict: Variant = restored_equipment[i]
		var b: ItemInstance = inv2.equipment.equipped[i]
		if a_dict == null:
			assert_eq(b, null)
		else:
			assert_ne(b, null, "equipment slot %d must survive the round trip" % i)
			assert_eq(ItemInstance.to_dict(b), a_dict, "equipment slot %d payload must match" % i)