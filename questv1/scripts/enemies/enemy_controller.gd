## M3 enemy actor. Uses the SAME combat contracts as the player
## (AI_BUILD_INSTRUCTIONS.md §8): PlayerStats + Hurtbox + take_hit() with
## the DamageCalculator result dictionary, and attacks go through
## AttackExecutor. AI behavior lives in EnemyBrain (data-driven by
## EnemyDefinition). Stats are built programmatically from the definition
## (same pattern as DummyActor), so the scene stays definition-agnostic.
class_name EnemyController
extends CharacterBody2D

signal defeated(enemy: Node, source: Node)

## Corpse rules (world-rule placeholders pending M7 tuning): a dead enemy
## stops being solid immediately (never blocks movement or loot pickup) and
## fades out + frees itself after CORPSE_FREE_SEC.
const CORPSE_FREE_SEC := 3.0
const CORPSE_FADE_SEC := 0.8

@export var balance: PlayerBalance = preload("res://data/balance/player_balance.tres")

## Set by the spawner via setup() BEFORE add_child. Content comes from
## EnemyDefinition data, never from the scene or code.
var definition: EnemyDefinition

var stats: PlayerStats
var hurtbox: Hurtbox
var brain: EnemyBrain

## Last horizontal facing (1 right, -1 left); same contract as the player.
var facing: int = -1
## Hitstun lockout: while false the brain stands still (same flag name as
## PlatformerController so combat code treats both uniformly).
var input_enabled: bool = true
## Horizontal move request in px/s, written by EnemyBrain, applied here.
var move_request: float = 0.0

var _hitstun_timer := 0.0
var _dead := false
var _visual: CanvasItem
var _telegraph_visual: CanvasItem
var _label: Label
var _corpse_tween: Tween


## Assign the definition and initial facing before adding to the tree.
func setup(definition_resource: EnemyDefinition, initial_facing: int = -1) -> void:
	definition = definition_resource
	facing = initial_facing


func _ready() -> void:
	add_to_group("enemy")
	if definition == null:
		push_error("[EnemyController] No EnemyDefinition assigned (call setup() before add_child).")
		set_process(false)
		set_physics_process(false)
		return

	# Stats built from the definition (DummyActor pattern).
	stats = PlayerStats.new()
	stats.name = "PlayerStats"
	add_child(stats)
	stats.engine.set_base_stat(PlayerStats.STAT_MAX_HEALTH, definition.max_health)
	stats.engine.set_base_stat(PlayerStats.STAT_DEFENSE, definition.defense)
	stats.restore_all()

	hurtbox = Hurtbox.new()
	hurtbox.name = "Hurtbox"
	add_child(hurtbox)

	brain = EnemyBrain.new()
	brain.name = "EnemyBrain"
	add_child(brain)

	_visual = get_node_or_null(^"Body") as CanvasItem
	_telegraph_visual = get_node_or_null(^"Telegraph") as CanvasItem
	_label = get_node_or_null(^"HealthLabel") as Label
	if _telegraph_visual != null:
		_telegraph_visual.modulate.a = 0.0
	stats.died.connect(_on_died)
	stats.health_changed.connect(func(_c: float, _m: float) -> void: _refresh_label())
	_refresh_label()
	if _label != null:
		_label.text = definition.display_name


func _process(delta: float) -> void:
	if _hitstun_timer > 0.0:
		_hitstun_timer -= delta
		if _hitstun_timer <= 0.0:
			input_enabled = true


func _physics_process(delta: float) -> void:
	if definition == null:
		return
	if not is_on_floor():
		velocity.y += balance.gravity * delta
	velocity.x = move_request
	move_and_slide()


## Same contract as PlayerActor.take_hit / DummyActor.take_hit.
func take_hit(result: Dictionary, direction: int, attack: AttackDefinition) -> void:
	if _dead or stats == null:
		return
	var source := result.get("source") as Node
	var dealt: int = stats.apply_damage(int(result.get("damage", 0)), source)

	var dir := 1 if direction >= 0 else -1
	# Enemies get a light knockback (they are not the primary feel subject).
	velocity.x += attack.knockback_x * float(dir) * 0.4
	velocity.y = minf(velocity.y, attack.knockback_y * 0.4)

	_hitstun_timer = maxf(_hitstun_timer, attack.hitstun_duration)
	input_enabled = false
	if brain != null:
		brain.on_actor_hit()
	_flash(Color(1.0, 0.4, 0.4))
	_refresh_label()
	# Hit broadcasting is AttackExecutor.resolve_hit's job (CombatService
	# group lookup) - nothing to do here.


func _flash(color: Color) -> void:
	if _visual == null:
		return
	_visual.modulate = color
	var tween := _visual.create_tween()
	tween.tween_property(_visual, "modulate", Color.WHITE, 0.15)


## Telegraph cue driven by EnemyBrain (0 = off, 1 = strike imminent).
func set_telegraph(intensity: float) -> void:
	if _telegraph_visual == null:
		return
	_telegraph_visual.modulate.a = clampf(intensity, 0.0, 1.0)


func _refresh_label() -> void:
	if _label == null or stats == null:
		return
	_label.text = "%s  %d/%d" % [definition.display_name if definition != null else "?", int(ceil(stats.health)), int(stats.max_health())]


func _on_died(_source: Node) -> void:
	if _dead:
		return
	_dead = true
	input_enabled = false
	move_request = 0.0
	if brain != null:
		brain.on_actor_died()
	if _visual != null:
		_visual.modulate = Color(0.35, 0.35, 0.35, 1.0)
	set_telegraph(0.0)
	defeated.emit(self, _source)
	_grant_xp(_source)
	_drop_loot()
	_begin_corpse_cleanup()


## The corpse must never block the player or the loot it just dropped:
## collisions go off at once, physics stops, then the body fades out and
## frees itself. respawn() cancels the cleanup if it happens in time.
func _begin_corpse_cleanup() -> void:
	var shape := get_node_or_null(^"CollisionShape2D") as CollisionShape2D
	if shape != null:
		shape.set_deferred("disabled", true)
	set_physics_process(false)
	if _label != null:
		_label.hide()
	if _visual != null:
		_corpse_tween = _visual.create_tween()
		_corpse_tween.tween_interval(maxf(CORPSE_FREE_SEC - CORPSE_FADE_SEC, 0.0))
		_corpse_tween.tween_property(_visual, "modulate:a", 0.0, CORPSE_FADE_SEC)
	get_tree().create_timer(CORPSE_FREE_SEC).timeout.connect(_free_corpse)


func _free_corpse() -> void:
	# Skipped when respawn() already revived this enemy.
	if _dead:
		queue_free()


## Loot drop (LOOT_AND_ECONOMY.md §10): rolls the definition's LootTable
## with the shared GameRng loot stream and spawns the result at the death
## position. Null table or no player in the tree = no drops.
func _drop_loot() -> void:
	if definition == null or definition.loot_table == null:
		return
	var player := get_tree().get_first_node_in_group("player") as Node
	if player == null:
		return
	var roller := LootSpawner.build_roller(player)
	LootSpawner.roll_and_spawn(definition.loot_table, roller, global_position, get_parent())


## XP reward is data (EnemyDefinition.xp_reward) granted to the player's
## ProgressionService when this enemy is defeated.
func _grant_xp(_source: Node) -> void:
	if definition == null or definition.xp_reward <= 0:
		return
	var player := get_tree().get_first_node_in_group("player") as Node
	if player == null:
		return
	var progression := player.get_node_or_null(^"ProgressionService") as ProgressionService
	if progression != null:
		progression.add_xp(definition.xp_reward)


func respawn() -> void:
	if stats == null or definition == null:
		return
	_dead = false
	# Cancel an in-flight corpse cleanup (the free timer self-guards via _dead).
	if _corpse_tween != null:
		_corpse_tween.kill()
		_corpse_tween = null
	set_physics_process(true)
	var shape := get_node_or_null(^"CollisionShape2D") as CollisionShape2D
	if shape != null:
		shape.disabled = false
	if _label != null:
		_label.show()
	stats.restore_all()
	_hitstun_timer = 0.0
	input_enabled = true
	move_request = 0.0
	velocity = Vector2.ZERO
	if _visual != null:
		_visual.modulate = Color.WHITE
	_refresh_label()
	if brain != null:
		brain.respawn()
