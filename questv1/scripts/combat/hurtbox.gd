## Receives hits on behalf of its parent actor (COMBAT_SYSTEM.md §7).
## Actor contract: parent exposes `stats: PlayerStats` and
## `take_hit(result: Dictionary, direction: int, attack: AttackDefinition)`.
## Grants POST_HIT_INVULN between hits to prevent stun-locking
## (STATS_AND_DAMAGE.md §6).
class_name Hurtbox
extends Area2D

## Collision layer that attack hitboxes/projectiles mask against.
const LAYER := 4

@export var balance: CombatBalance = preload("res://data/balance/combat_balance.tres")
## Body extents of the default shape created in _ready when no
## CollisionShape2D child exists. An Area2D without a shape detects
## nothing, so every hurtbox needs one. Matches the grey-box 20x40 body.
@export var body_size: Vector2 = Vector2(80.0, 160.0)

var owner_actor: Node = null
var _invuln_timer := 0.0


func _ready() -> void:
	collision_layer = LAYER
	collision_mask = 0
	monitorable = true
	owner_actor = get_parent()
	# An Area2D with no CollisionShape2D never overlaps anything -
	# attacks would silently whiff. Auto-create a body-sized shape.
	if find_child(^"CollisionShape2D", true, false) == null:
		var shape := RectangleShape2D.new()
		shape.size = body_size
		var collision := CollisionShape2D.new()
		collision.shape = shape
		# Grey-box bodies span y = -body_size.y .. 0, so centre the shape there.
		collision.position = Vector2(0.0, -body_size.y * 0.5)
		add_child(collision)


func _process(delta: float) -> void:
	_invuln_timer = maxf(0.0, _invuln_timer - delta)


func can_be_hit() -> bool:
	return _invuln_timer <= 0.0


func start_invulnerability() -> void:
	_invuln_timer = balance.post_hit_invuln
