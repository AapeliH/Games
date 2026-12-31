## First GUT test suite (M1): content validation sanity.
## Run headless: godot --headless --path questv1 -d --script res://addons/gut/gut_cmdln.gd -gtest=res://tests/unit/test_content_validator.gd -gexit
extends GutTest


func test_validate_returns_no_errors() -> void:
	var errors: Array[String] = ContentValidator.validate()
	assert_eq(errors.size(), 0, "ContentValidator.validate() should pass, got: %s" % [errors])


func test_player_balance_has_m1_jump_fields() -> void:
	var pb: PlayerBalance = load("res://data/balance/player_balance.tres")
	assert_not_null(pb, "player_balance.tres should load")
	for field_name: String in ["coyote_time", "jump_buffer_time", "jump_cut_multiplier"]:
		assert_true(field_name in pb, "player_balance should define field '%s'" % field_name)


func test_player_balance_jump_rules() -> void:
	var pb: PlayerBalance = load("res://data/balance/player_balance.tres")
	assert_lt(pb.jump_velocity, 0.0, "jump_velocity must be negative (up is -Y)")
	assert_between(pb.jump_cut_multiplier, 0.0, 1.0, "jump_cut_multiplier must be within 0..1")
	assert_gt(pb.coyote_time, 0.0, "coyote_time should be positive")
	assert_gt(pb.jump_buffer_time, 0.0, "jump_buffer_time should be positive")
	assert_gt(pb.gravity, 0.0, "gravity must be positive (down is +Y)")