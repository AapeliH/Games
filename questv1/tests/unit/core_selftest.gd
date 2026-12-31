## Headless self-test for M0 core services (save round-trip, RNG determinism,
## content validation). Run with:
##   godot --headless --path <project> --script tests/unit/core_selftest.gd
## Exits with code 0 on success, 1 on any failure.
extends SceneTree

var _failures := 0

func _init() -> void:
	_test_content_validator()
	_test_save_roundtrip()
	_test_rng_determinism()

	if _failures == 0:
		print("SELFTEST PASSED")
	else:
		print("SELFTEST FAILED: %d failure(s)" % _failures)
	quit(1 if _failures > 0 else 0)

func _fail(msg: String) -> void:
	_failures += 1
	printerr("FAIL: " + msg)

func _test_content_validator() -> void:
	print("== content validator ==")
	var validator := load("res://scripts/core/content_validator.gd")
	var errors: Array = validator.validate()
	if not errors.is_empty():
		_fail("validator reported errors: %s" % errors)
	else:
		print("validator: all balance resources valid")

func _test_save_roundtrip() -> void:
	print("== save service ==")
	var save_script := load("res://scripts/core/save_service.gd")
	var save = save_script.new()
	if save.has_save():
		save.delete_save()
	var state: Dictionary = {
		"campaign": {"current_region": "region_01", "regions_cleared": [], "adventures_completed": {}},
		"progression": {"character_level": 3, "xp": 250},
		"meta": {"gold": 42, "unlocks": ["lvl_mill"]},
		"settings": {"master_volume": 0.8},
	}
	var err: Error = save.save_game(state)
	if err != OK:
		_fail("save_game returned %d" % err)
		return
	var loaded: Dictionary = save.load_game()
	if loaded.get("meta", {}).get("gold") != 42:
		_fail("gold mismatch after round-trip: %s" % str(loaded))
	if loaded.get("progression", {}).get("character_level") != 3:
		_fail("character_level mismatch after round-trip")
	if loaded.get("version") != 1:
		_fail("version field missing/wrong after round-trip")
	# Missing fields should be filled from defaults (migration safety).
	loaded.erase("settings")
	save.delete_save()
	var fresh: Dictionary = save.load_game()
	if fresh.get("settings", {}).get("master_volume") != 1.0:
		_fail("defaults not applied for missing 'settings' key")
	save.free()
	print("save service: round-trip + defaults OK")

func _test_rng_determinism() -> void:
	print("== rng service ==")
	var rng_script := load("res://scripts/core/rng_service.gd")
	var rng1 = rng_script.new()
	var rng2 = rng_script.new()
	if rng1.stream("loot").randi() != rng2.stream("loot").randi():
		_fail("streams with same seed produced different values")
	if rng1.stream("loot").randi() == rng1.stream("combat").randi():
		_fail("different stream names produced identical values (streams not independent)")
	rng1.reseed(999)
	if rng1.get_base_seed() != 999:
		_fail("reseed did not update base seed")
	rng1.free()
	rng2.free()
	if _failures == 0:
		print("rng service: determinism + stream independence OK")