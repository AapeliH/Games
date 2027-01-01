## M3 enemy AI state machine: idle/wander -> chase -> telegraph (windup)
## -> attack -> cooldown. All tunables come from the owner's
## EnemyDefinition (data, never code). Randomness goes through the named
## "enemy_ai" RNG stream (GameRng) - never global randi(), so runs stay
## deterministic per seed (M0 RNG service rule).
class_name EnemyBrain
extends Node

signal state_changed(previous: int, current: int)

enum State { IDLE, CHASE, WINDUP, COOLDOWN, DEAD }

const RNG_STREAM := "enemy_ai"

var state: State = State.IDLE

var _controller: EnemyController
var _rng: RandomNumberGenerator
var _state_timer := 0.0
var _wander_dir := 0
var _attack_timer := 0.0


func _ready() -> void:
	_controller = get_parent() as EnemyController
	if _controller == null:
		push_error("[EnemyBrain] Parent is not an EnemyController.")
	_rng = _make_rng()


func _make_rng() -> RandomNumberGenerator:
	# Same lookup pattern as AttackExecutor: named stream off the GameRng
	# autoload, deterministic fallback for isolated tests.
	var rng_node := get_node_or_null(^"/root/GameRng")
	if rng_node != null and rng_node.has_method("stream"):
		return rng_node.stream(RNG_STREAM) as RandomNumberGenerator
	var fallback := RandomNumberGenerator.new()
	fallback.seed = 0
	return fallback


func _physics_process(delta: float) -> void:
	if _controller == null or _controller.definition == null:
		return
	if state == State.DEAD:
		_controller.move_request = 0.0
		return
	if not _controller.input_enabled:
		# Hitstun: stand still, timers keep ticking.
		_controller.move_request = 0.0
		_attack_timer = maxf(0.0, _attack_timer - delta)
		return

	var def := _controller.definition
	_attack_timer = maxf(0.0, _attack_timer - delta)
	var target := _find_target()
	var dist := _distance_to(target)

	match state:
		State.IDLE:
			_tick_wander(delta)
			if target != null and dist <= def.aggro_radius:
				_change_state(State.CHASE)
		State.CHASE:
			if target == null:
				_change_state(State.IDLE)
			elif dist <= def.attack_range:
				if _attack_timer <= 0.0:
					_start_windup()
				else:
					_move_towards(target, def.move_speed)
			elif dist > def.aggro_radius:
				_change_state(State.IDLE)
			else:
				_move_towards(target, def.move_speed)
		State.WINDUP:
			# Locked in place; telegraph ramps up to the strike.
			_controller.move_request = 0.0
			_state_timer -= delta
			var progress := 1.0 - clampf(_state_timer / maxf(def.telegraph_duration, 0.001), 0.0, 1.0)
			_controller.set_telegraph(progress)
			if _state_timer <= 0.0:
				_strike()
		State.COOLDOWN:
			if target != null and dist <= def.attack_range and _attack_timer <= 0.0:
				_start_windup()
			elif target != null and dist <= def.aggro_radius:
				_move_towards(target, def.move_speed)
			else:
				_state_timer -= delta
				if _state_timer <= 0.0:
					_change_state(State.IDLE)


func _tick_wander(delta: float) -> void:
	var def := _controller.definition
	_state_timer -= delta
	if _state_timer <= 0.0:
		# rng stream, never global randi (deterministic per seed).
		_wander_dir = _rng.randi_range(-1, 1)
		_state_timer = _rng.randf_range(0.8, 2.0)
	if _wander_dir != 0:
		_controller.facing = _wander_dir
	_controller.move_request = float(_wander_dir) * def.move_speed * def.wander_speed_fraction


func _move_towards(target: Node2D, speed: float) -> void:
	var dir := signf(target.global_position.x - _controller.global_position.x)
	if dir != 0.0:
		_controller.facing = int(dir)
	_controller.move_request = dir * speed


func _start_windup() -> void:
	var def := _controller.definition
	# Face the target at windup start; the strike direction locks in.
	var target := _find_target()
	if target != null:
		var dir := signf(target.global_position.x - _controller.global_position.x)
		if dir != 0.0:
			_controller.facing = int(dir)
	_change_state(State.WINDUP)
	_state_timer = def.telegraph_duration


func _strike() -> void:
	var def := _controller.definition
	_controller.set_telegraph(0.0)
	if def.attack != null:
		# Same contract as the player: AttackExecutor spawns hitbox/etc.
		AttackExecutor.execute(_controller, def.attack, _controller.facing)
	_attack_timer = def.attack_cooldown
	_change_state(State.COOLDOWN)
	_state_timer = 0.5


## Brief interruption on damage: the controller disables input (hitstun),
## which cancels windup so blocking/dodging can interrupt the telegraph.
func on_actor_hit() -> void:
	if state == State.WINDUP or state == State.COOLDOWN:
		_controller.set_telegraph(0.0)
		_change_state(State.CHASE)


func on_actor_died() -> void:
	_change_state(State.DEAD)


func respawn() -> void:
	_attack_timer = 0.0
	_wander_dir = 0
	_state_timer = 0.0
	_change_state(State.IDLE)


func _find_target() -> Node2D:
	for node: Node in get_tree().get_nodes_in_group("player"):
		var actor := node as Node2D
		if actor == null:
			continue
		var stats := actor.get_node_or_null(^"PlayerStats") as PlayerStats
		if stats == null or stats.health <= 0.0:
			continue
		return actor
	return null


func _distance_to(target: Node2D) -> float:
	if target == null:
		return INF
	return absf(target.global_position.x - _controller.global_position.x)


func _change_state(next: State) -> void:
	if state == next:
		return
	var previous := state
	state = next
	state_changed.emit(previous, next)
