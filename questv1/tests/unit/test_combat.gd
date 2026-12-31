## M2 combat unit tests: stat engine, damage formula, mana gating,
## attack slot contract, progression, and attack data files.
extends GutTest

const ATTACKS_DIR := "res://data/attacks/"
const ATTACK_FILES: Array[String] = [
	"a_sword_slash.tres",
	"a_heavy_smash.tres",
	"a_fireball.tres",
	"a_arcane_nova.tres",
	"a_mana_flood.tres",
]

var _balance: CombatBalance


func before_each() -> void:
	_balance = load("res://data/balance/combat_balance.tres") as CombatBalance
	assert_ne(_balance, null, "combat_balance.tres must load")


# ---------------------------------------------------------------- helpers

func _make_stats(defense: float = 0.0, crit_chance: float = 0.0) -> PlayerStats:
	var stats := PlayerStats.new()
	add_child_autofree(stats)
	stats.engine.set_base_stat(PlayerStats.STAT_DEFENSE, defense)
	stats.engine.set_base_stat(PlayerStats.STAT_CRIT_CHANCE, crit_chance)
	return stats


func _rng() -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = 12345
	return rng


func _make_attack(overrides: Dictionary = {}) -> AttackDefinition:
	var attack := AttackDefinition.new()
	attack.id = "test_attack"
	attack.display_name = "Test Attack"
	attack.base_damage = 100
	for key: String in overrides:
		attack.set(StringName(key), overrides[key])
	return attack


# ------------------------------------------------------------- stat engine

func test_stat_engine_formula() -> void:
	var engine := StatEngine.new()
	add_child_autofree(engine)
	engine.set_base_stat(&"power", 10.0)
	engine.add_flat_modifier(&"gear", &"power", 5.0)
	engine.add_percent_modifier(&"buff", &"power", 0.10)
	# (10 + 5) * (1 + 0.10) = 16.5
	assert_almost_eq(engine.get_resolved(&"power"), 16.5, 0.0001)


func test_stat_engine_remove_source_restores() -> void:
	var engine := StatEngine.new()
	add_child_autofree(engine)
	engine.set_base_stat(&"power", 10.0)
	engine.add_flat_modifier(&"gear", &"power", 5.0)
	assert_almost_eq(engine.get_resolved(&"power"), 15.0, 0.0001)
	engine.remove_source(&"gear")
	assert_almost_eq(engine.get_resolved(&"power"), 10.0, 0.0001)


func test_stat_engine_emits_change_signal() -> void:
	var engine := StatEngine.new()
	add_child_autofree(engine)
	engine.set_base_stat(&"power", 10.0)
	watch_signals(engine)
	engine.get_resolved(&"power")
	engine.bump_base_stat(&"power", 5.0)
	engine.get_resolved(&"power")
	assert_signal_emitted_with_parameters(engine, "stat_changed", [&"power", 10.0, 15.0])


# ------------------------------------------------------- damage calculator

func test_damage_no_modifiers_no_crit() -> void:
	var attacker: PlayerStats = _make_stats()
	var defender: PlayerStats = _make_stats()
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	assert_eq(result["damage"], 100)
	assert_false(result["blocked"])
	assert_false(result["crit"])


func test_damage_attack_power_flat_modifier() -> void:
	var attacker: PlayerStats = _make_stats()
	attacker.engine.add_flat_modifier(&"gear", PlayerStats.STAT_ATTACK_POWER_PCT, 0.10)
	var defender: PlayerStats = _make_stats()
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	assert_eq(result["damage"], 110)


func test_damage_defense_halves_at_defense_k() -> void:
	var attacker: PlayerStats = _make_stats()
	var defender: PlayerStats = _make_stats(100.0)  # defense_k is 100
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	assert_eq(result["damage"], 50)


func test_block_reduces_by_half() -> void:
	var attacker: PlayerStats = _make_stats()
	var defender: PlayerStats = _make_stats()
	defender.is_blocking = true
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	assert_eq(result["damage"], 50)
	assert_true(result["blocked"])


func test_block_cap_clamps_reduction() -> void:
	var attacker: PlayerStats = _make_stats()
	var defender: PlayerStats = _make_stats()
	defender.is_blocking = true
	defender.engine.set_base_stat(PlayerStats.STAT_BLOCK_REDUCTION, 0.9)
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	# reduction clamped to block_cap (0.75): 100 * 0.25 = 25
	assert_eq(result["damage"], 25)
	assert_true(result["blocked"])


func test_unblockable_ignores_block() -> void:
	var attacker: PlayerStats = _make_stats()
	var defender: PlayerStats = _make_stats()
	defender.is_blocking = true
	var attack := _make_attack({"blockable": false})
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, attack, _balance, _rng())
	assert_eq(result["damage"], 100)
	assert_false(result["blocked"])


func test_crit_applies_after_block() -> void:
	var attacker: PlayerStats = _make_stats(0.0, 1.0)  # always crits
	attacker.engine.set_base_stat(PlayerStats.STAT_CRIT_MULT, 2.0)
	var defender: PlayerStats = _make_stats()
	defender.is_blocking = true
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, _make_attack(), _balance, _rng())
	# 100 * 0.5 (block) * 2.0 (crit) = 100
	assert_eq(result["damage"], 100)
	assert_true(result["blocked"])
	assert_true(result["crit"])


func test_min_damage_floor() -> void:
	var attacker: PlayerStats = _make_stats(0.0, 0.0)
	var defender: PlayerStats = _make_stats(100000.0)
	var attack := _make_attack({"base_damage": 0})
	var result: Dictionary = DamageCalculator.calculate(
		attacker, defender, attack, _balance, _rng())
	assert_eq(result["damage"], _balance.min_damage)


# -------------------------------------------------------------- mana rules

func test_mana_spend_and_rejection() -> void:
	var stats: PlayerStats = _make_stats()
	assert_eq(int(stats.mana), int(stats.max_mana()))
	assert_false(stats.can_afford_mana(9999))
	assert_false(stats.spend_mana(9999))
	assert_eq(int(stats.mana), int(stats.max_mana()), "failed spend must not change mana")
	assert_true(stats.spend_mana(40))
	assert_eq(int(stats.mana), int(stats.max_mana()) - 40)


# ------------------------------------------------------- attack slot rules

func _make_slot_host() -> Node2D:
	var host := Node2D.new()
	add_child_autofree(host)
	# Stats must be parented under the host and named 'PlayerStats'
	# (AttackSlots resolves it as a sibling in _ready).
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	host.add_child(stats)
	host.add_child(_new_node("res://scripts/player/attack_slots.gd"))
	return host


func _new_node(script_path: String) -> Node:
	return (load(script_path) as GDScript).new()


func test_slot_physical_casts_then_cooldowns() -> void:
	var host := _make_slot_host()
	var slots: AttackSlots = host.get_child(1) as AttackSlots
	var sword: AttackDefinition = load(ATTACKS_DIR + "a_sword_slash.tres") as AttackDefinition
	slots.set_attack(0, sword)

	assert_true(slots.try_attack(0), "first cast must activate")
	assert_gt(slots.cooldown_remaining(0), 0.0)

	watch_signals(slots)
	assert_false(slots.try_attack(0), "second cast during cooldown must reject")
	assert_signal_emitted_with_parameters(slots, "cast_rejected", [0, "on cooldown"])


func test_slot_spell_mana_rejection_no_cooldown() -> void:
	var host := _make_slot_host()
	var slots: AttackSlots = host.get_child(1) as AttackSlots
	var flood: AttackDefinition = load(ATTACKS_DIR + "a_mana_flood.tres") as AttackDefinition
	assert_gt(float(flood.mana_cost), float(slots.stats.mana), "mana_flood must be unaffordable at base mana")
	slots.set_attack(0, flood)

	watch_signals(slots)
	assert_false(slots.try_attack(0))
	assert_signal_emitted_with_parameters(slots, "cast_rejected", [0, "insufficient mana"])
	assert_eq(slots.cooldown_remaining(0), 0.0, "mana rejection must not start cooldown")


func test_slot_empty_rejects() -> void:
	var host := _make_slot_host()
	var slots: AttackSlots = host.get_child(1) as AttackSlots
	watch_signals(slots)
	assert_false(slots.try_attack(0))
	assert_signal_emitted_with_parameters(slots, "cast_rejected", [0, "empty slot"])


# ------------------------------------------------------------- progression

func test_level_up_growth_and_restore() -> void:
	var host := Node2D.new()
	add_child_autofree(host)
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	host.add_child(stats)
	host.add_child(_new_node("res://scripts/player/progression_service.gd"))
	var progression: ProgressionService = host.get_child(1) as ProgressionService

	assert_eq(progression.level, 1)
	assert_eq(progression.xp_to_next(), 100)

	watch_signals(progression)
	progression.add_xp(100)
	assert_eq(progression.level, 2)
	assert_eq(progression.xp_to_next(), 200)
	assert_eq(int(stats.max_health()), 110, "level growth raises max health by 10")
	assert_eq(int(stats.health), int(stats.max_health()), "level up restores health")
	assert_signal_emitted(progression, "leveled_up")


# ----------------------------------------------------------- attack data

func test_attack_data_files_valid() -> void:
	var seen_ids: Dictionary = {}
	for file_name: String in ATTACK_FILES:
		var attack: AttackDefinition = load(ATTACKS_DIR + file_name) as AttackDefinition
		assert_ne(attack, null, "%s must load as AttackDefinition" % file_name)
		if attack == null:
			continue
		assert_false(attack.id.is_empty(), "%s must have an id" % file_name)
		assert_false(seen_ids.has(attack.id), "duplicate attack id: %s" % attack.id)
		seen_ids[attack.id] = true
		assert_gt(attack.base_damage, 0, "%s needs positive base_damage" % file_name)
		if attack.category == AttackDefinition.Category.PHYSICAL:
			assert_eq(attack.mana_cost, 0, "%s: physical attacks cost no mana" % file_name)
		else:
			assert_gt(attack.mana_cost, 0, "%s: spells cost mana" % file_name)


func test_sword_and_fireball_spot_checks() -> void:
	var sword: AttackDefinition = load(ATTACKS_DIR + "a_sword_slash.tres") as AttackDefinition
	assert_eq(sword.effect_type, AttackDefinition.EffectType.MELEE_HITBOX)
	var fireball: AttackDefinition = load(ATTACKS_DIR + "a_fireball.tres") as AttackDefinition
	assert_eq(fireball.effect_type, AttackDefinition.EffectType.PROJECTILE)
	assert_gt(fireball.projectile_speed, 0.0)


# ------------------------------------------------- end-to-end hit registration

func test_melee_hitbox_actually_damages_dummy() -> void:
	# Regression: hurtboxes shipped without a CollisionShape2D, so hitboxes
	# and projectiles silently whiffed (an Area2D with no shape overlaps
	# nothing). This drives the real player + dummy scenes end to end.
	var host := Node2D.new()
	add_child_autofree(host)

	var dummy: DummyActor = load("res://scenes/actors/dummies/dummy.tscn").instantiate()
	dummy.global_position = Vector2(0.0, 0.0)
	host.add_child(dummy)

	var player: Node2D = load("res://scenes/actors/player/player.tscn").instantiate()
	player.global_position = Vector2(-14.0, 0.0)
	host.add_child(player)

	var sword: AttackDefinition = load(ATTACKS_DIR + "a_sword_slash.tres") as AttackDefinition
	AttackExecutor.execute(player, sword, 1)

	# Let the startup window elapse and the active hitbox scan run.
	for _i: int in 30:
		await get_tree().physics_frame

	assert_lt(dummy.stats.health, 100.0, "sword hit must damage the dummy")


func test_fireball_actually_damages_dummy() -> void:
	# Same regression coverage for projectiles.
	var host := Node2D.new()
	add_child_autofree(host)

	var dummy: DummyActor = load("res://scenes/actors/dummies/dummy.tscn").instantiate()
	dummy.global_position = Vector2(120.0, 0.0)
	host.add_child(dummy)

	var player: Node2D = load("res://scenes/actors/player/player.tscn").instantiate()
	player.global_position = Vector2(0.0, 0.0)
	host.add_child(player)

	var fireball: AttackDefinition = load(ATTACKS_DIR + "a_fireball.tres") as AttackDefinition
	AttackExecutor.execute(player, fireball, 1)

	# Projectile travels at projectile_speed; give it plenty of frames.
	for _i: int in 60:
		await get_tree().physics_frame

	assert_lt(dummy.stats.health, 100.0, "fireball must damage the dummy")