## A concrete instance of a base item (LOOT_AND_ECONOMY.md §11 schema):
## {uid, base_id, rarity, affixes, value, level_req}. The uid is generated
## once at creation and preserved through save/load — never regenerated.
## Consumable stacks live on the instance as `count` (same uid, §9 stacking).
class_name ItemInstance
extends RefCounted

const RARITY_COMMON := "common"
const RARITY_MAGIC := "magic"

var uid: String = ""
var base_id: String = ""
var rarity: String = RARITY_COMMON
## Array of {"id": String, "value": float}. Magic only, 1-3 entries, unique.
var affixes: Array = []
var value: int = 0
var level_req: int = 1
## Stack count; 1 for equipment, up to stack_max for consumables.
var count: int = 1


func _init(p_uid: String = "", p_base_id: String = "", p_rarity: String = RARITY_COMMON,
		p_affixes: Array = [], p_value: int = 0, p_level_req: int = 1, p_count: int = 1) -> void:
	uid = p_uid
	base_id = p_base_id
	rarity = p_rarity
	affixes = p_affixes
	value = p_value
	level_req = p_level_req
	count = p_count


## Generates a fresh uid from a named RNG stream (never global randi). Falls
## back to a monotonic counter when no GameRng is in the tree (unit tests).
static var _uid_fallback_counter: int = 0


static func generate_uid(rng: RandomNumberGenerator) -> String:
	if rng != null:
		return "%08x" % rng.randi()
	_uid_fallback_counter += 1
	return "uid-%d" % _uid_fallback_counter


static func to_dict(instance: ItemInstance) -> Dictionary:
	var affix_dicts: Array = []
	for affix: Dictionary in instance.affixes:
		affix_dicts.append({"id": str(affix.get("id", "")), "value": float(affix.get("value", 0.0))})
	return {
		"uid": instance.uid,
		"base_id": instance.base_id,
		"rarity": instance.rarity,
		"affixes": affix_dicts,
		"value": instance.value,
		"level_req": instance.level_req,
		"count": instance.count,
	}


static func from_dict(data: Dictionary) -> ItemInstance:
	var affixes: Array = []
	for raw_affix: Variant in data.get("affixes", []):
		if raw_affix is Dictionary:
			affixes.append({"id": str(raw_affix.get("id", "")), "value": float(raw_affix.get("value", 0.0))})
	return ItemInstance.new(
		str(data.get("uid", "")),
		str(data.get("base_id", "")),
		str(data.get("rarity", RARITY_COMMON)),
		affixes,
		int(data.get("value", 0)),
		int(data.get("level_req", 1)),
		int(data.get("count", 1)),
	)