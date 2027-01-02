## M3 enemy unit tests: data files, block rules (pure function + slot
## rejection while blocking), enemy combat contract (same take_hit /
## AttackExecutor path as the player), XP reward, and the brain state
## machine (aggro -> windup -> strike) including telegraph interruption.
extends GutTest

const ENEMIES_DIR := "res://data/enemies/"
const ATTACKS_DIR := "res://data/attacks/"

var _def: EnemyDefinition
var _sword: AttackDefinition


func before_each() -> void:
	_def = load(ENEMIES_DIR + "wanderer_1.tres") as EnemyDefinition
	_sword = load(ATTACKS_DIR + "a_sword_slash.tres") as AttackDefinition


# ------------------------------------------------------------------- data

func test_wanderer_definition_valid() -> void:
	assert_ne(_def, null, "wanderer_1.tres must load")
	assert_eq(_def.id, "wanderer_1")
	assert_false(_def.display_name.is_empty())
	assert_gt(_def.max_health, 0)
	assert_gt(_def.move_speed, 0.0)
	assert_ne(_def.attack, null, "definition must carry an attack")
	assert_eq(_def.attack.category, AttackDefinition.Category.PHYSICAL)


func test_spawn_configs_reuse_same_definition() -> void:
	# M3 acceptance: ONE definition reused in the Feel Lab AND a second scene.
	var lab: EnemySpawnConfig = load(ENEMIES_DIR + "spawn_feel_lab.tres") as EnemySpawnConfig
	var arena: EnemySpawnConfig = load(ENEMIES_DIR + "spawn_enemy_arena.tres") as EnemySpawnConfig
	assert_ne(lab, null, "spawn_feel_lab.tres must load")
	assert_ne(arena, null, "spawn_enemy_arena.tres must load")
	assert_eq(lab.scene_id, "feel_lab")
	assert_eq(arena.scene_id, "enemy_arena")
	assert_eq(lab.definition, arena.definition, "both scenes must share one definition")
	assert_eq(lab.definition, _def)
	assert_gt(lab.positions.size(), 0)
	assert_gt(arena.positions.size(), 0)


# ------------------------------------------------------------------- block

func test_block_state_rules_are_pure_and_ground_only() -> void:
	var grounded := BlockController.resolve_block_state(true, true, true)
	assert_true(grounded["is_blocking"], "block works on the ground")
	assert_true(grounded["can_block"])

	var airborne := BlockController.resolve_block_state(true, false, true)
	assert_false(airborne["is_blocking"], "block is ground-only")
	assert_false(airborne["can_block"], "airborne actor cannot block")

	var stunned := BlockController.resolve_block_state(true, true, false)
	assert_false(stunned["is_blocking"], "hitstun cancels block")

	var idle := BlockController.resolve_block_state(false, true, true)
	assert_false(idle["is_blocking"])
	assert_true(idle["can_block"])


func test_slots_reject_attacks_while_blocking() -> void:
	# Holding block cancels attacks (M3 block contract).
	var host := Node2D.new()
	add_child_autofree(host)
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	host.add_child(stats)
	host.add_child((load("res://scripts/player/attack_slots.gd") as GDScript).new())
	var slots: AttackSlots = host.get_child(1) as AttackSlots
	slots.set_attack(0, _sword)

	stats.is_blocking = true
	watch_signals(slots)
	assert_false(slots.try_attack(0), "attack must be rejected while blocking")
	assert_signal_emitted_with_parameters(slots, "cast_rejected", [0, "blocking"])


func test_enemy_rng_uses_named_stream() -> void:
	# AI randomness must go through the GameRng "enemy_ai" stream, never
	# global randi (M0 determinism rule).
	var rng_node := get_node_or_null(^"/root/GameRng")
	assert_ne(rng_node, null, "GameRng autoload must exist")
	var stream := rng_node.call("stream", "enemy_ai") as RandomNumberGenerator
	assert_ne(stream, null, "enemy_ai stream must resolve")


# -------------------------------------------------------- combat contract

func _spawn_enemy(host: Node, at: Vector2, facing: int = -1) -> EnemyController:
	var enemy: EnemyController = load("res://scenes/actors/enemies/enemy.tscn").instantiate()
	enemy.setup(_def, facing)
	enemy.global_position = at
	host.add_child(enemy)
	return enemy


func test_player_sword_damages_enemy_end_to_end() -> void:
	# Same contract as the dummy: player hitbox -> enemy Hurtbox -> take_hit.
	var host := Node2D.new()
	add_child_autofree(host)
	var enemy := _spawn_enemy(host, Vector2(0.0, 0.0))

	var player: Node2D = load("res://scenes/actors/player/player.tscn").instantiate()
	player.global_position = Vector2(-14.0, 0.0)
	host.add_child(player)

	AttackExecutor.execute(player, _sword, 1)
	for _i: int in 30:
		await get_tree().physics_frame

	assert_lt(enemy.stats.health, enemy.stats.max_health(), "sword must damage the enemy")


func test_enemy_hit_causes_hitstun_and_interrupts_windup() -> void:
	var host := Node2D.new()
	add_child_autofree(host)
	var enemy := _spawn_enemy(host, Vector2(0.0, 0.0))

	var player: Node2D = load("res://scenes/actors/player/player.tscn").instantiate()
	player.global_position = Vector2(20.0, 0.0)  # inside attack_range
	host.add_child(player)

	# IDLE -> CHASE -> WINDUP once in range.
	for _i: int in 10:
		await get_tree().physics_frame
	assert_eq(enemy.brain.state, EnemyBrain.State.WINDUP, "enemy in range must wind up")
	var telegraph := enemy.get_node_or_null(^"Telegraph") as CanvasItem
	assert_gt(telegraph.modulate.a, 0.0, "telegraph must be visible during windup")

	enemy.take_hit({"damage": 1, "source": player}, 1, _sword)
	assert_false(enemy.input_enabled, "hit must apply hitstun")
	assert_eq(enemy.brain.state, EnemyBrain.State.CHASE, "hit must cancel the windup")


func test_enemy_death_emits_defeated_and_grants_xp() -> void:
	var host := Node2D.new()
	add_child_autofree(host)

	# Minimal fake player: group "player" + PlayerStats + ProgressionService.
	var fake := Node2D.new()
	fake.name = "Player"
	fake.add_to_group("player")
	var pstats := PlayerStats.new()
	pstats.name = "PlayerStats"
	fake.add_child(pstats)
	var pprog: Node = (load("res://scripts/player/progression_service.gd") as GDScript).new()
	pprog.name = "ProgressionService"
	fake.add_child(pprog)
	host.add_child(fake)
	var progression: ProgressionService = fake.get_child(1) as ProgressionService

	var enemy := _spawn_enemy(host, Vector2(200.0, 0.0))
	watch_signals(enemy)
	enemy.take_hit({"damage": 9999, "source": fake}, 1, _sword)

	assert_signal_emitted(enemy, "defeated")
	assert_eq(progression.xp, _def.xp_reward, "XP reward must come from the definition")


func test_enemy_respawn_restores_health_and_state() -> void:
	var host := Node2D.new()
	add_child_autofree(host)
	var enemy := _spawn_enemy(host, Vector2(0.0, 0.0))
	enemy.take_hit({"damage": 9999, "source": null}, 1, _sword)
	assert_eq(enemy.brain.state, EnemyBrain.State.DEAD)

	# Corpse rules: the dead body must not block movement or loot pickup.
	assert_false(enemy.is_physics_processing(), "corpse must stop physics on death")
	await get_tree().physics_frame
	var shape := enemy.get_node(^"CollisionShape2D") as CollisionShape2D
	assert_true(shape.disabled, "corpse collision must be disabled on death")

	enemy.respawn()
	assert_false(shape.disabled, "respawn restores solid collision")
	assert_true(enemy.is_physics_processing(), "respawn resumes physics")
	assert_eq(enemy.brain.state, EnemyBrain.State.IDLE)
	assert_eq(enemy.stats.health, enemy.stats.max_health())