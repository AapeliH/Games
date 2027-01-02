## Per-level progress data model (WORLD_AND_PROGRESS.md §3). Holds ONLY
## permanent progress: flags, opened chests, found secrets, defeated
## persistent enemies, quest kill counters. Regular enemy kills are NOT
## recorded (they respawn every level entry). Owned by the level framework;
## persisted inside the SaveService state under the "levels" key, one
## dictionary per level_id.
class_name LevelProgressState
extends RefCounted

## Stable level identifier, e.g. "lvl_mill".
var level_id: String = ""

## Session-only: the last activated checkpoint id. Reset on every level
## entry (WORLD_AND_PROGRESS.md §4/§5); never written to the save file.
var checkpoint_id: String = ""

## Arbitrary level flags (doors, grates). Persisted.
var flags: Dictionary = {}

## Chest ids already opened. Persisted. Chests are single-open.
var chests_opened: Array[String] = []

## Secret ids already discovered. Persisted.
var secrets_found: Array[String] = []

## Persistent-enemy ids already defeated. Persisted; they stay defeated.
var defeated_persistent_enemies: Array[String] = []

## Quest kill counters keyed by enemy id. Persisted; governed by quests.
var quest_kills: Dictionary = {}


func _init(p_level_id: String = "") -> void:
	level_id = p_level_id


func is_chest_opened(chest_id: String) -> bool:
	return chests_opened.has(chest_id)


func mark_chest_opened(chest_id: String) -> void:
	if not chests_opened.has(chest_id):
		chests_opened.append(chest_id)


func is_secret_found(secret_id: String) -> bool:
	return secrets_found.has(secret_id)


func mark_secret_found(secret_id: String) -> void:
	if not secrets_found.has(secret_id):
		secrets_found.append(secret_id)


func is_persistent_defeated(persistent_id: String) -> bool:
	return defeated_persistent_enemies.has(persistent_id)


func mark_persistent_defeated(persistent_id: String) -> void:
	if not defeated_persistent_enemies.has(persistent_id):
		defeated_persistent_enemies.append(persistent_id)


func has_flag(flag_id: String) -> bool:
	return bool(flags.get(flag_id, false))


func set_flag(flag_id: String, value: bool) -> void:
	flags[flag_id] = value


func bump_quest_kill(enemy_id: String, amount: int = 1) -> void:
	quest_kills[enemy_id] = int(quest_kills.get(enemy_id, 0)) + amount


func get_quest_kill_count(enemy_id: String) -> int:
	return int(quest_kills.get(enemy_id, 0))


## Plain-Dictionary form for SaveService persistence. checkpoint_id is
## deliberately excluded: it is session-only per WORLD_AND_PROGRESS.md §5.
func to_dict() -> Dictionary:
	return {
		"level_id": level_id,
		"flags": flags.duplicate(true),
		"chests_opened": chests_opened.duplicate(),
		"secrets_found": secrets_found.duplicate(),
		"defeated_persistent_enemies": defeated_persistent_enemies.duplicate(),
		"quest_kills": quest_kills.duplicate(true),
	}


## Rebuilds from a persisted dictionary. Unknown/missing keys fall back to
## empty defaults so added fields never break older saves.
static func from_dict(data: Dictionary) -> LevelProgressState:
	var state := LevelProgressState.new(str(data.get("level_id", "")))
	var raw_flags: Variant = data.get("flags", {})
	if raw_flags is Dictionary:
		state.flags = (raw_flags as Dictionary).duplicate(true)
	state.chests_opened = _string_array(data.get("chests_opened", []))
	state.secrets_found = _string_array(data.get("secrets_found", []))
	state.defeated_persistent_enemies = _string_array(data.get("defeated_persistent_enemies", []))
	var raw_kills: Variant = data.get("quest_kills", {})
	if raw_kills is Dictionary:
		for key: Variant in raw_kills:
			state.quest_kills[str(key)] = int(raw_kills[key])
	return state


static func _string_array(raw: Variant) -> Array[String]:
	var out: Array[String] = []
	if raw is Array:
		for entry: Variant in raw:
			out.append(str(entry))
	return out