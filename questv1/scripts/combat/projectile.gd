## Simple grey-box projectile for PROJECTILE effect attacks (COMBAT_SYSTEM.md §5).
## Travels in a straight line, resolves one hit then expires, or times out
## after projectile_lifetime. Created and configured entirely in code by
## AttackExecutor so levels need no projectile scenes of their own.
class_name Projectile
extends Area2D

var _attack: AttackDefinition
var _attacker: Node2D
var _direction: int = 1
var _velocity := Vector2.ZERO
var _life := 0.0
var _resolved := false


## Must be called before add_child().
func setup(attack: AttackDefinition, attacker: Node2D, direction: int) -> void:
	_attack = attack
	_attacker = attacker
	_direction = 1 if direction >= 0 else -1


func _ready() -> void:
	collision_layer = 0
	collision_mask = Hurtbox.LAYER
	monitorable = false
	_velocity = Vector2(_attack.projectile_speed * float(_direction), 0.0)
	_life = _attack.projectile_lifetime
	area_entered.connect(_on_area_entered)

	var size := 32.0
	var shape := RectangleShape2D.new()
	shape.size = Vector2(size, size)
	var collision := CollisionShape2D.new()
	collision.shape = shape
	add_child(collision)

	var visual := ColorRect.new()
	visual.size = Vector2(size, size)
	visual.position = Vector2(-size, -size) * 0.5
	visual.color = Color(0.4, 0.75, 1.0)
	add_child(visual)


func _process(delta: float) -> void:
	global_position += _velocity * delta
	_life -= delta
	if _life <= 0.0:
		queue_free()


func _on_area_entered(area: Area2D) -> void:
	if _resolved:
		return
	var hurtbox := area as Hurtbox
	if hurtbox == null or hurtbox.owner_actor == null or hurtbox.owner_actor == _attacker:
		return
	if not hurtbox.can_be_hit():
		return
	_resolved = true
	AttackExecutor.resolve_hit(_attacker, hurtbox, _attack, _direction)
	queue_free()