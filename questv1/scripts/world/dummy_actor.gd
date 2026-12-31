## Training dummy for the Combat Feel Lab: a static target with PlayerStats,
## a Hurtbox, and an HP label. Accepts hits through the same contract as
## the player (stats + take_hit). Not a combat participant - no attacks.
class_name DummyActor
extends StaticBody2D

signal defeated(target: Node)

@export var dummy_health: int = 100
## Extra defense to test the defense formula in the Feel Lab.
@export var defense_override: int = 0

var stats: PlayerStats
var hurtbox: Hurtbox

var _dead := false
var _visual: CanvasItem
var _label: Label


func _ready() -> void:
	add_to_group("dummy")
	stats = PlayerStats.new()
	stats.name = "PlayerStats"
	add_child(stats)
	stats.engine.set_base_stat(PlayerStats.STAT_MAX_HEALTH, dummy_health)
	stats.engine.set_base_stat(PlayerStats.STAT_DEFENSE, defense_override)
	stats.restore_all()

	hurtbox = Hurtbox.new()
	hurtbox.name = "Hurtbox"
	add_child(hurtbox)

	_visual = get_node_or_null(^"Body") as CanvasItem
	_label = get_node_or_null(^"HealthLabel") as Label
	stats.died.connect(_on_died)
	stats.health_changed.connect(_on_health_changed)
	_refresh_label()


func _on_health_changed(current: float, maximum: float) -> void:
	_refresh_label()


func _refresh_label() -> void:
	if _label == null or stats == null:
		return
	var suffix := "  DEF %d" % defense_override if defense_override != 0 else ""
	_label.text = "%d/%d%s" % [int(ceil(stats.health)), int(stats.max_health()), suffix]


## Same contract as PlayerActor.take_hit.
func take_hit(result: Dictionary, _direction: int, _attack: AttackDefinition) -> void:
	if _dead or stats == null:
		return
	var source := result.get("source") as Node
	stats.apply_damage(int(result.get("damage", 0)), source)
	if _visual != null:
		var tint := Color(0.7, 0.7, 0.7, 1.0) if bool(result.get("blocked", false)) else Color(1.0, 0.4, 0.4, 1.0)
		_visual.modulate = tint
		var tween := _visual.create_tween()
		tween.tween_property(_visual, "modulate", Color.WHITE, 0.15)


func _on_died(_source: Node) -> void:
	_dead = true
	if _visual != null:
		_visual.modulate = Color(0.35, 0.35, 0.35, 1.0)
	if _label != null:
		_label.text += "  DEFEATED"
	defeated.emit(self)


func respawn() -> void:
	if stats == null:
		return
	_dead = false
	stats.restore_all()
	if _visual != null:
		_visual.modulate = Color.WHITE
	_refresh_label()


func kill() -> void:
	if _dead or stats == null:
		return
	stats.apply_damage(int(ceil(stats.health)) + 1)