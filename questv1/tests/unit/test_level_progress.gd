## M7 persistence unit tests (WORLD_AND_PROGRESS.md §3-§5): LevelProgressState
## serialization round-trips (with checkpoint_id deliberately excluded as
## session-only), tolerant from_dict parsing, SaveService default merging for
## the new "levels"/"stash" keys, stash save/load round-trips, and Chest
## single-open behaviour (persisted-opened chests stay closed-loot, the
## opened signal fires exactly once).
extends GutTest

const SAVE_SCRIPT := "res://scripts/core/save_service.gd"


# ------------------------------------------------- LevelProgressState roundtrip

func test_progress_roundtrip_preserves_all_fields() -> void:
	var state := LevelProgressState.new("showcase_01")
	state.set_flag("gate_open", true)
	state.mark_chest_opened("chest_a")
	state.mark_secret_found("secret_b")
	state.mark_persistent_defeated("boss_c")
	state.bump_quest_kill("wanderer", 3)
	state.checkpoint_id = "cp_session" # must NOT survive persistence

	var restored := LevelProgressState.from_dict(state.to_dict())
	assert_eq(restored.level_id, "showcase_01")
	assert_true(restored.has_flag("gate_open"))
	assert_true(restored.is_chest_opened("chest_a"))
	assert_true(restored.is_secret_found("secret_b"))
	assert_true(restored.is_persistent_defeated("boss_c"))
	assert_eq(restored.get_quest_kill_count("wanderer"), 3)


func test_checkpoint_id_is_never_persisted() -> void:
	var state := LevelProgressState.new("lvl_x")
	state.checkpoint_id = "cp_1"
	var data: Dictionary = state.to_dict()
	assert_false(data.has("checkpoint_id"), "checkpoint_id is session-only")
	var restored := LevelProgressState.from_dict(data)
	assert_eq(restored.checkpoint_id, "", "restored checkpoint must start empty")


func test_progress_marks_are_idempotent() -> void:
	var state := LevelProgressState.new("lvl_x")
	state.mark_chest_opened("c")
	state.mark_chest_opened("c")
	state.mark_secret_found("s")
	state.mark_secret_found("s")
	state.mark_persistent_defeated("p")
	state.mark_persistent_defeated("p")
	assert_eq(state.chests_opened.size(), 1)
	assert_eq(state.secrets_found.size(), 1)
	assert_eq(state.defeated_persistent_enemies.size(), 1)


func test_from_dict_tolerates_missing_and_malformed_data() -> void:
	var restored := LevelProgressState.from_dict({"level_id": "lvl_x"})
	assert_eq(restored.level_id, "lvl_x")
	assert_eq(restored.chests_opened.size(), 0)
	assert_eq(restored.flags.size(), 0)
	assert_eq(restored.get_quest_kill_count("nobody"), 0)

	# Malformed types fall back to empty defaults instead of crashing.
	var messy := LevelProgressState.from_dict({
		"level_id": 5,
		"chests_opened": "not-an-array",
		"flags": [1, 2, 3],
		"quest_kills": "nope",
	})
	assert_eq(messy.level_id, "5")
	assert_eq(messy.chests_opened.size(), 0)
	assert_eq(messy.flags.size(), 0)
	assert_eq(messy.quest_kills.size(), 0)


# ------------------------------------------------------------------- SaveService

func _save_script() -> Node:
	var script: GDScript = load(SAVE_SCRIPT)
	var instance: Node = script.new()
	add_child_autofree(instance)
	if instance.has_method("has_save") and instance.has_save():
		instance.delete_save()
	return instance


func test_save_service_provides_level_and_stash_defaults() -> void:
	var save := _save_script()
	var state: Dictionary = save.load_game()
	assert_true(state.has("levels"), "missing 'levels' key must default")
	assert_true(state["levels"] is Dictionary)
	assert_true(state.has("stash"), "missing 'stash' key must default")
	assert_true((state["stash"] as Dictionary).has("items"))


func test_level_progress_survives_save_load() -> void:
	var save := _save_script()
	var state := LevelProgressState.new("showcase_01")
	state.mark_chest_opened("chest_1")
	state.mark_secret_found("secret_1")
	state.mark_persistent_defeated("boss_1")
	state.checkpoint_id = "cp_1"

	var root: Dictionary = save.load_game()
	var levels: Dictionary = root["levels"]
	levels["showcase_01"] = state.to_dict()
	assert_eq(save.save_game(root), OK)

	var loaded: Dictionary = save.load_game()
	var saved_levels: Dictionary = loaded["levels"]
	assert_true(saved_levels.has("showcase_01"))
	var restored := LevelProgressState.from_dict(saved_levels["showcase_01"])
	assert_true(restored.is_chest_opened("chest_1"))
	assert_true(restored.is_secret_found("secret_1"))
	assert_true(restored.is_persistent_defeated("boss_1"))
	assert_eq(restored.checkpoint_id, "", "checkpoint must not persist")


func test_stash_survives_save_load() -> void:
	var save := _save_script()
	var stash := StashService.new()
	var db := ItemDatabase.new()
	add_child_autofree(db)
	db.rebuild()
	var definition: ItemDefinition = db.get_item("iron_sword")
	stash.deposit(ItemInstance.new("u1", "iron_sword", ItemInstance.RARITY_COMMON,
		[], definition.base_value, definition.level_req, 1))

	var root: Dictionary = save.load_game()
	root["stash"] = stash.to_dict()
	assert_eq(save.save_game(root), OK)

	var loaded: Dictionary = save.load_game()
	var restored := StashService.new()
	restored.from_dict(loaded["stash"])
	assert_eq(restored.items.size(), 1)
	assert_eq(str(restored.items[0]["base_id"]), "iron_sword")


# ------------------------------------------------------------------------ Chest

var _player_host: Node2D


func before_each() -> void:
	_player_host = Node2D.new()
	_player_host.add_to_group("player")
	add_child_autofree(_player_host)
	var inv := InventoryService.new()
	inv.name = "InventoryService"
	_player_host.add_child(inv)


func _make_chest(persisted_open: bool = false) -> Chest:
	var chest := Chest.new()
	chest.chest_id = "chest_test"
	chest.loot_table = load("res://data/loot_tables/lt_chest_common.tres")
	add_child_autofree(chest)
	if persisted_open:
		chest.mark_opened_without_drop()
	return chest


func test_open_chest_fires_once_and_blocks_refire() -> void:
	var chest := _make_chest()
	watch_signals(chest)
	assert_true(chest.open_chest(_player_host))
	assert_signal_emitted(chest, "opened")
	assert_true(chest.is_open)
	# Second contact must be a no-op.
	assert_false(chest.open_chest(_player_host))
	assert_signal_emit_count(chest, "opened", 1)


func test_persisted_opened_chest_stays_closed_loot() -> void:
	var chest := _make_chest(true)
	watch_signals(chest)
	assert_true(chest.is_open, "persisted chests load as opened")
	assert_false(chest.open_chest(_player_host))
	assert_signal_not_emitted(chest, "opened")
	# No drop may spawn for an already-opened chest.
	var parent: Node = chest.get_parent()
	var before := parent.get_child_count()
	chest.open_chest(_player_host)
	assert_eq(parent.get_child_count(), before,
		"opened chest must not spawn drops")


func test_fresh_chest_spawns_drop() -> void:
	var chest := _make_chest()
	var parent: Node = chest.get_parent()
	var before := parent.get_child_count()
	assert_true(chest.open_chest(_player_host))
	# Chest table presence chance is 1.0, so exactly one pickup must spawn.
	assert_eq(parent.get_child_count(), before + 1)