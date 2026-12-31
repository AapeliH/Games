## Boot-time content validator (M0).
## Per AI_BUILD_INSTRUCTIONS.md: "Validate content at boot (fail loudly with
## file+field)". Checks that required balance resources exist, load, and have
## sane values. Runs from boot.gd BEFORE anything else; any error aborts boot.
## Later milestones extend this to items/attacks/enemies/quests data.
class_name ContentValidator

## Map of required resource path -> required field names.
const REQUIRED_RESOURCES := {
	"res://data/balance/combat_balance.tres": [
		"defense_k", "min_damage", "block_cap", "block_move_speed_multiplier",
		"post_hit_invuln", "mana_regen_per_sec", "mana_regen_delay",
		"level_xp_base", "level_health_gain", "level_mana_gain", "level_attack_gain", "level_cap",
	],
	"res://data/balance/economy_balance.tres": [
		"rarity_multiplier_common", "rarity_multiplier_magic", "sell_rate", "vendor_markup",
	],
	"res://data/balance/rarity_config.tres": [
		"item_chance_regular_enemy", "item_chance_chest",
		"magic_chance_regular_enemy", "magic_chance_chest",
		"magic_affix_min", "magic_affix_max", "affix_count_weights",
	],
	"res://data/balance/player_balance.tres": [
		"max_health", "max_mana", "block_reduction_pct", "crit_chance", "crit_mult",
		"move_speed", "jump_velocity", "gravity",
		"coyote_time", "jump_buffer_time", "jump_cut_multiplier",
	],
}


## Returns an array of human-readable error strings ("file: field — problem").
## Empty array means content is valid.
static func validate() -> Array[String]:
	var errors: Array[String] = []
	for path: String in REQUIRED_RESOURCES:
		_validate_one(path, errors)
	return errors


static func _validate_one(path: String, errors: Array[String]) -> void:
	if not ResourceLoader.exists(path):
		errors.append("%s: missing resource file" % path)
		return
	var res: Resource = load(path)
	if res == null:
		errors.append("%s: failed to load (script error or corrupt file)" % path)
		return
	for field_name: String in REQUIRED_RESOURCES[path]:
		if not (field_name in res):
			errors.append("%s: missing field '%s'" % [path, field_name])
			continue
		var value: Variant = res.get(field_name)
		if value == null:
			errors.append("%s: field '%s' is null" % [path, field_name])
		elif value is float and (value as float) != (value as float):
			errors.append("%s: field '%s' is NaN" % [path, field_name])
	_check_rules(path, res, errors)


## Cross-field sanity checks. Failing loudly here catches bad tunings early.
static func _check_rules(path: String, res: Resource, errors: Array[String]) -> void:
	if path == "res://data/balance/combat_balance.tres":
		var cb := res as CombatBalance
		if cb.block_cap < 0.0 or cb.block_cap > 1.0:
			errors.append("%s: block_cap '%s' must be within 0..1" % [path, cb.block_cap])
		if cb.level_cap < 2:
			errors.append("%s: level_cap '%s' must be >= 2" % [path, cb.level_cap])
	elif path == "res://data/balance/economy_balance.tres":
		var eb := res as EconomyBalance
		if eb.sell_rate <= 0.0 or eb.sell_rate > 1.0:
			errors.append("%s: sell_rate '%s' must be within (0..1]" % [path, eb.sell_rate])
	elif path == "res://data/balance/rarity_config.tres":
		var rc := res as RarityConfig
		if rc.magic_affix_min > rc.magic_affix_max:
			errors.append("%s: magic_affix_min '%d' > magic_affix_max '%d'" % [path, rc.magic_affix_min, rc.magic_affix_max])
		for field_name in ["item_chance_regular_enemy", "item_chance_chest", "magic_chance_regular_enemy", "magic_chance_chest"]:
			var c: float = rc.get(field_name)
			if c < 0.0 or c > 1.0:
				errors.append("%s: field '%s' value '%s' must be within 0..1" % [path, field_name, c])
	elif path == "res://data/balance/player_balance.tres":
		var pb := res as PlayerBalance
		if pb.max_health <= 0 or pb.max_mana < 0:
			errors.append("%s: max_health '%d' must be > 0 and max_mana '%d' >= 0" % [path, pb.max_health, pb.max_mana])
		if pb.jump_cut_multiplier < 0.0 or pb.jump_cut_multiplier > 1.0:
			errors.append("%s: jump_cut_multiplier '%s' must be within 0..1" % [path, pb.jump_cut_multiplier])
		if pb.jump_velocity >= 0.0:
			errors.append("%s: jump_velocity '%s' must be negative (up is -Y)" % [path, pb.jump_velocity])