## The three equipment slots (LOOT_AND_ECONOMY.md §4): Attack 1, Attack 2,
## Armor. A pure container plus the stat/attack bindings an equipped item
## creates — inventory storage and swap logic live in InventoryService.
##
## Stat contributions use dedicated StatEngine sources so re-equipping
## replaces (never stacks) the previous item's contributions:
##   - &"equip_armor_base": armor base defense + block fraction
##   - &"equip_armor_affix": magic affixes on the armor
##   - &"equip_attack_1_affix" / &"equip_attack_2_affix": affixes on weapons/spells
class_name EquipmentLoadout
extends Node

signal equipment_changed(slot: int, instance: ItemInstance)
signal equip_rejected(reason: String)

enum Slot { ATTACK_1, ATTACK_2, ARMOR, COUNT }

const SOURCE_ARMOR_BASE := &"equip_armor_base"
const SOURCE_ARMOR_AFFIX := &"equip_armor_affix"
const SOURCE_ATTACK_1_AFFIX := &"equip_attack_1_affix"
const SOURCE_ATTACK_2_AFFIX := &"equip_attack_2_affix"

## equipped[slot] is an ItemInstance or null. Equipped items are NOT stored
## in the inventory (LOOT_AND_ECONOMY.md §9).
var equipped: Array = [null, null, null]

var stats: PlayerStats = null
var attack_slots: AttackSlots = null


func _ready() -> void:
	stats = get_node_or_null(^"../PlayerStats") as PlayerStats
	attack_slots = get_node_or_null(^"../AttackSlots") as AttackSlots
	if stats == null:
		push_error("EquipmentLoadout: missing sibling PlayerStats")


## Returns the slot an item of this definition should go into, or -1 when it
## cannot be equipped (consumable, or both attack slots are occupied).
func auto_slot_for(definition: ItemDefinition) -> int:
	if definition == null:
		return -1
	match definition.category:
		ItemDefinition.Category.WEAPON, ItemDefinition.Category.SPELL:
			if attack_slots == null:
				return -1
			for slot: int in [Slot.ATTACK_1, Slot.ATTACK_2]:
				if equipped[slot] == null:
					return slot
			return -1
		ItemDefinition.Category.ARMOR:
			return Slot.ARMOR
	return -1


func can_equip(definition: ItemDefinition) -> bool:
	return auto_slot_for(definition) != -1


## Equips `instance` into `slot`, replacing whatever was there. The caller is
## responsible for returning the replaced item to the inventory. Returns false
## (with equip_rejected) when the definition does not fit the slot.
func equip(slot: int, instance: ItemInstance, definition: ItemDefinition) -> bool:
	if slot < 0 or slot >= Slot.COUNT:
		equip_rejected.emit("invalid slot")
		return false
	if definition == null or not definition.is_equippable():
		equip_rejected.emit("item cannot be equipped")
		return false
	var fits := false
	match definition.category:
		ItemDefinition.Category.WEAPON, ItemDefinition.Category.SPELL:
			fits = slot == Slot.ATTACK_1 or slot == Slot.ATTACK_2
		ItemDefinition.Category.ARMOR:
			fits = slot == Slot.ARMOR
	if not fits:
		equip_rejected.emit("item does not fit slot")
		return false

	_clear_slot(slot)
	equipped[slot] = instance
	if definition.category == ItemDefinition.Category.ARMOR:
		_apply_armor(slot, definition)
	else:
		_apply_attack(slot, definition)
		_apply_attack_affixes(slot, instance)
	equipment_changed.emit(slot, instance)
	return true


## Removes the item from `slot` and returns it (null when nothing was there).
func unequip(slot: int) -> ItemInstance:
	if slot < 0 or slot >= Slot.COUNT:
		return null
	var instance: ItemInstance = equipped[slot]
	_clear_slot(slot)
	if instance != null:
		equipment_changed.emit(slot, null)
	return instance


func _clear_slot(slot: int) -> void:
	if stats != null and stats.engine != null:
		match slot:
			Slot.ARMOR:
				stats.engine.remove_source(SOURCE_ARMOR_BASE)
				stats.engine.remove_source(SOURCE_ARMOR_AFFIX)
			Slot.ATTACK_1:
				stats.engine.remove_source(SOURCE_ATTACK_1_AFFIX)
			Slot.ATTACK_2:
				stats.engine.remove_source(SOURCE_ATTACK_2_AFFIX)
	match slot:
		Slot.ATTACK_1, Slot.ATTACK_2:
			if attack_slots != null:
				attack_slots.set_attack(slot, null)
	equipped[slot] = null


func _apply_armor(slot: int, definition: ItemDefinition) -> void:
	if stats == null or stats.engine == null:
		return
	if definition.defense != 0:
		stats.engine.add_flat_modifier(SOURCE_ARMOR_BASE, PlayerStats.STAT_DEFENSE, float(definition.defense))
	if definition.block_reduction_pct != 0.0:
		stats.engine.add_flat_modifier(SOURCE_ARMOR_BASE, PlayerStats.STAT_BLOCK_REDUCTION, definition.block_reduction_pct)
	_apply_affixes(SOURCE_ARMOR_AFFIX, equipped[slot])


func _apply_attack(slot: int, definition: ItemDefinition) -> void:
	if attack_slots != null:
		attack_slots.set_attack(slot, definition.attack)


func _apply_attack_affixes(slot: int, instance: ItemInstance) -> void:
	if stats == null or stats.engine == null or instance == null:
		return
	var source := SOURCE_ATTACK_1_AFFIX if slot == Slot.ATTACK_1 else SOURCE_ATTACK_2_AFFIX
	_apply_affixes(source, instance)


## All affix values are raw stat deltas (fractions for *_pct stats), so they
## are applied as flat modifiers. Percent modifiers would be no-ops on the
## zero-based attack_power_pct / move_speed_pct stats.
func _apply_affixes(source: StringName, instance: ItemInstance) -> void:
	if instance == null or stats == null or stats.engine == null:
		return
	for affix: Dictionary in instance.affixes:
		var affix_id: String = str(affix.get("id", ""))
		if not AffixRegistry.has_affix(affix_id):
			push_warning("EquipmentLoadout: unknown affix '%s' on %s ignored" % [affix_id, instance.base_id])
			continue
		stats.engine.add_flat_modifier(source, StringName(affix_id), float(affix.get("value", 0.0)))
