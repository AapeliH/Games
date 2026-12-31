## Follow camera with a rectangular deadzone and optional level-bounds clamp.
## Scene-level tunables (deadzone, smoothing) are @export on purpose; gameplay
## tuning constants stay in balance resources.
class_name FollowCamera
extends Camera2D

@export var target: Node2D
## Half-size of the deadzone rectangle centered on the camera (px).
@export var deadzone: Vector2 = Vector2(40.0, 28.0)
## Camera follow speed in px/s (0 = instant).
@export var follow_speed: float = 480.0
## World-space bounds the camera is clamped to. Empty rect = no clamp.
@export var bounds: Rect2 = Rect2()


func _process(delta: float) -> void:
	if target == null:
		return
	var desired := _compute_desired_position()
	if follow_speed <= 0.0:
		global_position = desired
	else:
		global_position = global_position.move_toward(desired, follow_speed * delta)
	_clamp_to_bounds()


func _compute_desired_position() -> Vector2:
	var to_target: Vector2 = target.global_position - global_position
	var overshoot := Vector2(
		maxf(absf(to_target.x) - deadzone.x * 0.5, 0.0),
		maxf(absf(to_target.y) - deadzone.y * 0.5, 0.0)
	)
	return global_position + Vector2(signf(to_target.x), signf(to_target.y)) * overshoot


func _clamp_to_bounds() -> void:
	if bounds.size == Vector2.ZERO:
		return
	var half_view := get_viewport_rect().size * 0.5 / zoom
	var min_pos := bounds.position + half_view
	var max_pos := bounds.end - half_view
	global_position.x = clampf(global_position.x, min_pos.x, max_pos.x)
	global_position.y = clampf(global_position.y, min_pos.y, max_pos.y)