## Composition root for the player actor (M2): attaches stats, progression,
## attack slots, and a hurtbox; handles hit reactions (knockback, hitstun,
## post-hit invulnerability via Hurtbox) and death/respawn.
## Movement lives in PlatformerController (this extends it).
class_name PlayerActor
extends PlatformerController

signal died(source: Node)

var stats: PlayerStats
var progression: ProgressionService
var slots: AttackSlots
var hurtbox: Hurtbox

var _hitstun_timer := 0.0
var _visual: CanvasItem


func _ready() -> void:
	stats = get_node_or_null(^"PlayerStats") as PlayerStats
	progression = get_node_or_null(^"ProgressionService") as ProgressionService
	slots = get_node_or_null(^"AttackSlots") as AttackSlots
	hurtbox = get_node_or_null(^"Hurtbox") as Hurtbox
	if stats == null:
		push_error("[PlayerActor] Missing PlayerStats child.")
	if progression == null:
		push_error("[PlayerActor] Missing ProgressionService child.")
	if slots == null:
		push_error("[PlayerActor] Missing AttackSlots child.")
	if hurtbox == null:
		push_error("[PlayerActor] Missing Hurtbox child.")
	_visual = get_node_or_null(^"Body") as CanvasItem
	if stats != null:
		stats.died.connect(_on_stats_died)


func _process(delta: float) -> void:
	if _hitstun_timer > 0.0:
		_hitstun_timer -= delta
		if _hitstun_timer <= 0.0:
			input_enabled = true


## Called by AttackExecutor hit resolution. `result` is the DamageCalculator
## dictionary {damage, blocked, crit, source}.
func take_hit(result: Dictionary, direction: int, attack: AttackDefinition) -> void:
	if stats == null:
		return
	var amount: int = int(result.get("damage", 0))
	var source := result.get("source") as Node
	stats.apply_damage(amount, source)

	var dir := 1 if direction >= 0 else -1
	var kb_scale := 0.5 if bool(result.get("blocked", false)) else 1.0
	velocity.x += attack.knockback_x * float(dir) * kb_scale
	velocity.y = minf(velocity.y, attack.knockback_y * kb_scale)

	_hitstun_timer = maxf(_hitstun_timer, attack.hitstun_duration)
	input_enabled = false
	_flash()


func _flash() -> void:
	if _visual == null:
		return
	_visual.modulate = Color(1.0, 0.35, 0.35)
	var tween := _visual.create_tween()
	tween.tween_property(_visual, "modulate", Color.WHITE, 0.15)


func _on_stats_died(source: Node) -> void:
	died.emit(source)


func respawn() -> void:
	if stats != null:
		stats.restore_all()
	_hitstun_timer = 0.0
	input_enabled = true
	reset_motion()
	if _visual != null:
		_visual.modulate = Color.WHITE