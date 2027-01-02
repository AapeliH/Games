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
	"res://data/balance/affix_balance.tres": [
		"roll_ranges",
	],
}


## Returns an array of human-readable error strings ("file: field — problem").
## Empty array means content is valid.
static func validate() -> Array[String]:
	var errors: Array[String] = []
	for path: String in REQUIRED_RESOURCES:
		_validate_one(path, errors)
	_validate_attack_files(errors)
	_validate_enemy_files(errors)
	_validate_item_files(errors)
	_validate_affix_balance(errors)
	_validate_loot_files(errors)
	_validate_vendor_files(errors)
	return errors


## Names of .tres files under dir. Exported builds list text resources as
## "*.tres.remap"; load() resolves the .tres path transparently, so the
## suffix is trimmed. Without this, every export-time scan below silently
## validates zero files (web export bug observed 2027-01-02).
static func _list_tres_names(dir: String) -> Array[String]:
	var names: Array[String] = []
	for file_name: String in DirAccess.get_files_at(dir):
		var base_name := file_name.trim_suffix(".remap")
		if base_name.ends_with(".tres"):
			names.append(base_name)
	return names


## M2: every .tres under data/attacks/ must be a sane AttackDefinition
## (physical attacks cost no mana; spells always do — STATS_AND_DAMAGE.md §6).
static func _validate_attack_files(errors: Array[String]) -> void:
	var dir := "res://data/attacks"
	if not DirAccess.dir_exists_absolute(dir):
		errors.append("%s: missing attacks directory" % dir)
		return
	var seen_ids: Dictionary = {}
	for file_name: String in _list_tres_names(dir):
		var path := dir.path_join(file_name)
		var res: Resource = load(path)
		if res == null or not (res is AttackDefinition):
			errors.append("%s: not a valid AttackDefinition resource" % path)
			continue
		var attack := res as AttackDefinition
		if attack.id.is_empty():
			errors.append("%s: field 'id' is empty" % path)
		elif seen_ids.has(attack.id):
			errors.append("%s: duplicate attack id '%s' (also in %s)" % [path, attack.id, seen_ids[attack.id]])
		else:
			seen_ids[attack.id] = path
		if attack.display_name.is_empty():
			errors.append("%s: field 'display_name' is empty" % path)
		if attack.base_damage <= 0:
			errors.append("%s: field 'base_damage' '%d' must be > 0" % [path, attack.base_damage])
		if attack.cooldown < 0.0:
			errors.append("%s: field 'cooldown' '%s' must be >= 0" % [path, attack.cooldown])
		if attack.startup < 0.0 or attack.active < 0.0 or attack.recovery < 0.0:
			errors.append("%s: startup/active/recovery must all be >= 0" % path)
		if attack.category == AttackDefinition.Category.PHYSICAL and attack.mana_cost != 0:
			errors.append("%s: PHYSICAL attack must have mana_cost 0 (got %d)" % [path, attack.mana_cost])
		if attack.category == AttackDefinition.Category.SPELL and attack.mana_cost <= 0:
			errors.append("%s: SPELL attack must have mana_cost > 0 (got %d)" % [path, attack.mana_cost])


## M3: every .tres under data/enemies/ must be a sane EnemyDefinition or
## EnemySpawnConfig. Definitions: unique non-empty id, positive stats,
## non-null attack. Spawn configs: valid scene_id and non-null definition.
static func _validate_enemy_files(errors: Array[String]) -> void:
	var dir := "res://data/enemies"
	if not DirAccess.dir_exists_absolute(dir):
		errors.append("%s: missing enemies directory" % dir)
		return
	var seen_ids: Dictionary = {}
	for file_name: String in _list_tres_names(dir):
		var path := dir.path_join(file_name)
		var res: Resource = load(path)
		if res == null:
			errors.append("%s: failed to load" % path)
			continue
		if res is EnemyDefinition:
			_validate_enemy_definition(path, res as EnemyDefinition, seen_ids, errors)
		elif res is EnemySpawnConfig:
			_validate_spawn_config(path, res as EnemySpawnConfig, errors)
		else:
			errors.append("%s: neither EnemyDefinition nor EnemySpawnConfig" % path)


static func _validate_enemy_definition(path: String, def: EnemyDefinition, seen_ids: Dictionary, errors: Array[String]) -> void:
	if def.id.is_empty():
		errors.append("%s: field 'id' is empty" % path)
	elif seen_ids.has(def.id):
		errors.append("%s: duplicate enemy id '%s' (also in %s)" % [path, def.id, seen_ids[def.id]])
	else:
		seen_ids[def.id] = path
	if def.display_name.is_empty():
		errors.append("%s: field 'display_name' is empty" % path)
	if def.max_health <= 0:
		errors.append("%s: field 'max_health' '%d' must be > 0" % [path, def.max_health])
	if def.xp_reward < 0:
		errors.append("%s: field 'xp_reward' '%d' must be >= 0" % [path, def.xp_reward])
	if def.move_speed <= 0.0:
		errors.append("%s: field 'move_speed' '%s' must be > 0" % [path, def.move_speed])
	if def.wander_speed_fraction < 0.0 or def.wander_speed_fraction > 1.0:
		errors.append("%s: field 'wander_speed_fraction' '%s' must be within 0..1" % [path, def.wander_speed_fraction])
	if def.aggro_radius <= 0.0 or def.attack_range <= 0.0:
		errors.append("%s: aggro_radius/attack_range must be > 0" % path)
	if def.telegraph_duration < 0.0:
		errors.append("%s: field 'telegraph_duration' must be >= 0" % path)
	if def.attack_cooldown < 0.0:
		errors.append("%s: field 'attack_cooldown' must be >= 0" % path)
	if def.attack == null:
		errors.append("%s: field 'attack' is null (required)" % path)


static func _validate_spawn_config(path: String, config: EnemySpawnConfig, errors: Array[String]) -> void:
	if config.scene_id.is_empty():
		errors.append("%s: field 'scene_id' is empty" % path)
	if config.definition == null:
		errors.append("%s: field 'definition' is null" % path)
	for i: int in config.positions.size():
		if config.positions[i].y == 0.0:
			errors.append("%s: positions[%d] is at y=0 (likely unfilled)" % [path, i])


## M4 (LOOT_AND_ECONOMY.md §13): every .tres under data/items/ must be a sane
## ItemDefinition or LoadoutPreset. Items: unique non-empty id, weapons/spells
## reference a real AttackDefinition, armor has sane defense/block, consumables
## have positive effect and stack cap. Loadout presets reference real item ids.
static func _validate_item_files(errors: Array[String]) -> void:
	var dir := "res://data/items"
	if not DirAccess.dir_exists_absolute(dir):
		errors.append("%s: missing items directory" % dir)
		return
	var seen_ids: Dictionary = {}
	for file_name: String in _list_tres_names(dir):
		var path := dir.path_join(file_name)
		var res: Resource = load(path)
		if res == null:
			errors.append("%s: failed to load" % path)
			continue
		if res is ItemDefinition:
			_validate_item_definition(path, res as ItemDefinition, seen_ids, errors)
		elif res is LoadoutPreset:
			_validate_loadout_preset(path, res as LoadoutPreset, errors)
		else:
			errors.append("%s: neither ItemDefinition nor LoadoutPreset" % path)


static func _validate_item_definition(path: String, item: ItemDefinition, seen_ids: Dictionary, errors: Array[String]) -> void:
	if item.id.is_empty():
		errors.append("%s: field 'id' is empty" % path)
	elif seen_ids.has(item.id):
		errors.append("%s: duplicate item id '%s' (also in %s)" % [path, item.id, seen_ids[item.id]])
	else:
		seen_ids[item.id] = path
	if item.display_name.is_empty():
		errors.append("%s: field 'display_name' is empty" % path)
	if item.base_value < 0:
		errors.append("%s: field 'base_value' '%d' must be >= 0" % [path, item.base_value])
	if item.level_req < 1:
		errors.append("%s: field 'level_req' '%d' must be >= 1" % [path, item.level_req])
	match item.category:
		ItemDefinition.Category.WEAPON, ItemDefinition.Category.SPELL:
			if item.attack == null:
				errors.append("%s: field 'attack' is null (required for weapons/spells)" % path)
			elif item.attack.id.is_empty():
				errors.append("%s: referenced attack has no id" % path)
		ItemDefinition.Category.ARMOR:
			if item.defense < 0:
				errors.append("%s: field 'defense' '%d' must be >= 0" % [path, item.defense])
			if item.block_reduction_pct < 0.0 or item.block_reduction_pct > 1.0:
				errors.append("%s: field 'block_reduction_pct' '%s' must be within 0..1" % [path, item.block_reduction_pct])
		ItemDefinition.Category.CONSUMABLE:
			if item.effect_value <= 0:
				errors.append("%s: field 'effect_value' '%d' must be > 0 for consumables" % [path, item.effect_value])
			if item.stack_max < 1:
				errors.append("%s: field 'stack_max' '%d' must be >= 1" % [path, item.stack_max])


static func _validate_loadout_preset(path: String, preset: LoadoutPreset, errors: Array[String]) -> void:
	if preset.id.is_empty():
		errors.append("%s: field 'id' is empty" % path)
	if preset.item_ids.size() != preset.item_counts.size():
		errors.append("%s: item_ids and item_counts sizes differ" % path)
	var dir := "res://data/items"
	var valid_ids: Dictionary = {}
	for file_name: String in _list_tres_names(dir):
		var res: Resource = load(dir.path_join(file_name))
		if res is ItemDefinition:
			valid_ids[(res as ItemDefinition).id] = true
	for item_id: String in [preset.attack_1_id, preset.attack_2_id, preset.armor_id] + preset.item_ids:
		if item_id.is_empty():
			continue
		if not valid_ids.has(item_id):
			errors.append("%s: references unknown item id '%s'" % [path, item_id])


## M6 (LOOT_AND_ECONOMY.md §3, §13): every registry affix must have a roll
## range in AffixBalance, and every range must be sane (min <= max, min > 0).
## Extra ranges for unknown affix ids are also an error (stale data).
static func _validate_affix_balance(errors: Array[String]) -> void:
	var path := "res://data/balance/affix_balance.tres"
	var res: Resource = load(path)
	if res == null or not (res is AffixBalance):
		errors.append("%s: not a valid AffixBalance resource" % path)
		return
	var ab := res as AffixBalance
	for affix_id: String in AffixRegistry.AFFIXES:
		if not ab.has_range(affix_id):
			errors.append("%s: missing roll range for affix '%s'" % [path, affix_id])
			continue
		var r: Vector2 = ab.get_range(affix_id)
		if r.x <= 0.0 or r.y <= 0.0:
			errors.append("%s: affix '%s' range %s must be positive" % [path, affix_id, str(r)])
		elif r.x > r.y:
			errors.append("%s: affix '%s' range min %s > max %s" % [path, affix_id, str(r.x), str(r.y)])
	for key: Variant in ab.roll_ranges:
		if not AffixRegistry.has_affix(String(key)):
			errors.append("%s: roll range for unknown affix '%s'" % [path, String(key)])


## M6 (LOOT_AND_ECONOMY.md §10, §13): every .tres under data/loot_tables/
## must be a sane LootTable with a unique non-empty id, non-empty entries,
## and entries referencing real item ids with positive weights.
static func _validate_loot_files(errors: Array[String]) -> void:
	var dir := "res://data/loot_tables"
	if not DirAccess.dir_exists_absolute(dir):
		errors.append("%s: missing loot_tables directory" % dir)
		return
	var valid_item_ids := _collect_item_ids()
	var seen_ids: Dictionary = {}
	for file_name: String in _list_tres_names(dir):
		var path := dir.path_join(file_name)
		var res: Resource = load(path)
		if res == null or not (res is LootTable):
			errors.append("%s: not a valid LootTable resource" % path)
			continue
		var table := res as LootTable
		if table.id.is_empty():
			errors.append("%s: field 'id' is empty" % path)
		elif seen_ids.has(table.id):
			errors.append("%s: duplicate loot table id '%s' (also in %s)" % [path, table.id, seen_ids[table.id]])
		else:
			seen_ids[table.id] = path
		if table.entries.is_empty():
			errors.append("%s: field 'entries' is empty" % path)
		for entry: Variant in table.entries:
			var e := entry as Dictionary
			if e == null or not e.has("item_id") or not e.has("weight"):
				errors.append("%s: entry %s must have 'item_id' and 'weight'" % [path, str(entry)])
				continue
			if not valid_item_ids.has(String(e["item_id"])):
				errors.append("%s: entry references unknown item id '%s'" % [path, String(e["item_id"])])
			if int(e["weight"]) <= 0:
				errors.append("%s: entry '%s' weight '%s' must be > 0" % [path, String(e["item_id"]), str(e["weight"])])


## M6: every .tres under data/vendor/ must be a VendorStock whose item ids
## all reference real items.
static func _validate_vendor_files(errors: Array[String]) -> void:
	var dir := "res://data/vendor"
	if not DirAccess.dir_exists_absolute(dir):
		errors.append("%s: missing vendor directory" % dir)
		return
	var valid_item_ids := _collect_item_ids()
	for file_name: String in _list_tres_names(dir):
		var path := dir.path_join(file_name)
		var res: Resource = load(path)
		if res == null or not (res is VendorStock):
			errors.append("%s: not a valid VendorStock resource" % path)
			continue
		var stock := res as VendorStock
		if stock.id.is_empty():
			errors.append("%s: field 'id' is empty" % path)
		if stock.item_ids.is_empty():
			errors.append("%s: field 'item_ids' is empty" % path)
		for item_id: String in stock.item_ids:
			if not valid_item_ids.has(item_id):
				errors.append("%s: references unknown item id '%s'" % [path, item_id])


## Every ItemDefinition id under data/items/ (shared by loot/vendor checks).
static func _collect_item_ids() -> Dictionary:
	var valid_ids: Dictionary = {}
	var dir := "res://data/items"
	if not DirAccess.dir_exists_absolute(dir):
		return valid_ids
	for file_name: String in _list_tres_names(dir):
		var res: Resource = load(dir.path_join(file_name))
		if res is ItemDefinition:
			var item := res as ItemDefinition
			if not item.id.is_empty():
				valid_ids[item.id] = true
	return valid_ids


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