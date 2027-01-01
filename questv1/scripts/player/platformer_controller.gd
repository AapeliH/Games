## M1 side-scroll movement component: run, jump, gravity, collision.
## Jump feel: coyote time, jump buffering, variable jump height.
## All tunables come from PlayerBalance (data/balance/player_balance.tres).
class_name PlatformerController
extends CharacterBody2D

@export var balance: PlayerBalance = preload("res://data/balance/player_balance.tres")

## Last horizontal facing (1 right, -1 left); drives hitbox/projectile spawn.
var facing: int = 1
## Hitstun lockout: when false, movement and jump input are ignored
## (M2 hit reactions). Enemies (M3) use the same flag.
var input_enabled: bool = true
## Run-speed scale (1.0 normally). The M3 BlockController drops this to
## block_move_speed_multiplier (0.40) while blocking.
var speed_multiplier: float = 1.0

var _coyote_timer: float = 0.0
var _buffer_timer: float = 0.0


func _physics_process(delta: float) -> void:
	_apply_gravity(delta)
	_update_coyote(delta)
	_update_jump_buffer(delta)
	_handle_run()
	_handle_jump()
	move_and_slide()


func _apply_gravity(delta: float) -> void:
	if not is_on_floor():
		velocity.y += balance.gravity * delta


func _update_coyote(delta: float) -> void:
	if is_on_floor():
		_coyote_timer = balance.coyote_time
	else:
		_coyote_timer = maxf(_coyote_timer - delta, 0.0)


func _update_jump_buffer(delta: float) -> void:
	if Input.is_action_just_pressed("jump"):
		_buffer_timer = balance.jump_buffer_time
	else:
		_buffer_timer = maxf(_buffer_timer - delta, 0.0)


func _handle_run() -> void:
	var direction := Input.get_axis("move_left", "move_right")
	if not input_enabled:
		direction = 0.0
	if direction != 0.0:
		facing = 1 if direction > 0.0 else -1
	velocity.x = direction * balance.move_speed * speed_multiplier


func _handle_jump() -> void:
	if not input_enabled:
		return
	var can_jump: bool = is_on_floor() or _coyote_timer > 0.0
	if _buffer_timer > 0.0 and can_jump:
		velocity.y = balance.jump_velocity
		_buffer_timer = 0.0
		_coyote_timer = 0.0
	elif Input.is_action_just_released("jump") and velocity.y < 0.0:
		# Variable jump height: cutting the button short cuts the rise.
		velocity.y *= balance.jump_cut_multiplier


## Resets state after a respawn/teleport so timers do not carry over.
func reset_motion() -> void:
	velocity = Vector2.ZERO
	_coyote_timer = 0.0
	_buffer_timer = 0.0