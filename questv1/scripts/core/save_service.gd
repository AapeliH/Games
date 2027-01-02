## Autoload singleton: SaveService (M0 stub).
## Writes/reads a versioned JSON save file under user://. Later milestones add
## real state fields and migrations; the version field is in place from day one
## so old saves are never silently misread (per PROJECT_STATUS.md open questions).
extends Node

const SAVE_VERSION := 1
const SAVE_PATH := "user://savegame.json"

## Default (new game) save state. Extend per milestone as systems land.
const DEFAULT_STATE := {
	"version": SAVE_VERSION,
	"campaign": {
		"current_region": "region_01",
		"regions_cleared": [],
		"adventures_completed": {},
	},
	"progression": {
		"character_level": 1,
		"xp": 0,
	},
	"levels": {
		# Per-level permanent progress (WORLD_AND_PROGRESS.md §3):
		# level_id -> LevelProgressState.to_dict(). Added in M7; older saves
		# simply lack the key and fall back to this empty default.
	},
	"meta": {
		# Starting purse so the vendor/economy slice is usable from turn one
		# (LOOT_AND_ECONOMY.md economy assumptions).
		"gold": 25,
		"unlocks": [],
	},
	"stash": {
		# Unlimited city stash contents (StashService.to_dict()), M7. Older
		# saves lack the key and fall back to this empty default.
		"items": [],
	},
	"settings": {
		"master_volume": 1.0,
	},
}


func has_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)


func save_game(state: Dictionary) -> Error:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		push_error("[SaveService] Could not open '%s' for writing: %d" % [SAVE_PATH, FileAccess.get_open_error()])
		return FileAccess.get_open_error()
	var out := state.duplicate(true)
	out["version"] = SAVE_VERSION
	file.store_string(JSON.stringify(out, "\t"))
	file.close()
	print("[SaveService] Saved versioned state (v%d) to %s" % [SAVE_VERSION, SAVE_PATH])
	return OK


## Returns the saved state, migrated to the current SAVE_VERSION.
## Missing keys fall back to defaults so added fields never break old saves.
func load_game() -> Dictionary:
	if not has_save():
		return DEFAULT_STATE.duplicate(true)
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		push_error("[SaveService] Could not open '%s' for reading: %d" % [SAVE_PATH, FileAccess.get_open_error()])
		return DEFAULT_STATE.duplicate(true)
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if parsed is not Dictionary:
		push_error("[SaveService] Save file '%s' is corrupt; falling back to defaults." % SAVE_PATH)
		return DEFAULT_STATE.duplicate(true)

	var saved_version: int = int(parsed.get("version", 0))
	if saved_version > SAVE_VERSION:
		push_error("[SaveService] Save version %d is newer than supported %d." % [saved_version, SAVE_VERSION])
		return DEFAULT_STATE.duplicate(true)
	if saved_version < SAVE_VERSION:
		print("[SaveService] Migrating save v%d -> v%d" % [saved_version, SAVE_VERSION])
		# M0: no migrations yet; future: step-by-step migrate vN -> vN+1 here.
	parsed["version"] = SAVE_VERSION
	for key in DEFAULT_STATE:
		if not parsed.has(key):
			parsed[key] = (DEFAULT_STATE[key] as Dictionary).duplicate(true) if DEFAULT_STATE[key] is Dictionary else DEFAULT_STATE[key]
	return parsed


func delete_save() -> void:
	if has_save():
		DirAccess.remove_absolute(SAVE_PATH)
		print("[SaveService] Save deleted.")
