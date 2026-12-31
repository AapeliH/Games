## Transient attack hitbox spawned by AttackExecutor for one activation
## (COMBAT_SYSTEM.md §7). State machine: startup -> active -> recovery -> freed.
## One hit per target per activation unless the attack declares multi_hit
## (STATS_AND_DAMAGE.md §6). Damage resolves via AttackExecutor.resolve_hit.
class_name Hitbox
extends Area2D

enum Phase { STARTUP, ACTIVE, RECOVERY }

var _attack: AttackDefinition
var _attacker: Node2D
var _direction: int = 1
var _phase: Phase = Phase.STARTUP
var _timer := 0.0
var _hit_targets: Array = []


## Must be called before add_child().
func setup(attack: AttackDefinition, attacker: Node2D, direction: int) -> void:
	_attack = attack
	_attacker = attacker
	_direction = 1 if direction >= 0 else -1


func _ready() -> void:
	collision_layer = 0
	collision_mask = Hurtbox.LAYER
	monitorable = false
	# Grey-box visual so hitboxes are visible for feel testing.
	var visual := ColorRect.new()
	visual.size = _attack.hitbox_size
	visual.position = -_attack.hitbox_size * 0.5
	visual.color = Color(1.0, 0.85, 0.2, 0.35)
	add_child(visual)
	var shape := RectangleShape2D.new()
	shape.size = _attack.hitbox_size
	var collision := CollisionShape2D.new()
	collision.shape = shape
	add_child(collision)
	# No hits can land during startup.
	monitoring = false
	_timer = _attack.startup
	if _timer <= 0.0:
		_enter_active()


func _process(delta: float) -> void:
	_timer -= delta
	if _timer > 0.0:
		return
	match _phase:
		Phase.STARTUP:
			_enter_active()
		Phase.ACTIVE:
			_scan_for_hits()
			if _timer <= 0.0:
				_phase = Phase.RECOVERY
				monitoring = false
				visual_color(Color(0.6, 0.6, 0.6, 0.25))
				_timer = _attack.recovery
		Phase.RECOVERY:
			queue_free()


func _enter_active() -> void:
	_phase = Phase.ACTIVE
	monitoring = true
	_timer = _attack.active


func _scan_for_hits() -> void:
	# The attacker can be freed mid-swing (death, scene change); bail out safely.
	if not is_instance_valid(_attacker):
		queue_free()
		return
	for area: Area2D in get_overlapping_areas():
		var hurtbox := area as Hurtbox
		if hurtbox == null or hurtbox.owner_actor == null:
			continue
		if hurtbox.owner_actor == _attacker:
			continue
		if _hit_targets.has(hurtbox.owner_actor):
			continue
		if not hurtbox.can_be_hit():
			continue
		AttackExecutor.resolve_hit(_attacker, hurtbox, _attack, _direction)
		_hit_targets.append(hurtbox.owner_actor)


func visual_color(c: Color) -> void:
	var children := get_children()
	if not children.is_empty() and children[0] is ColorRect:
		(children[0] as ColorRect).color = c
