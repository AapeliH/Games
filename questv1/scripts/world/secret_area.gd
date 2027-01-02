## Secret area (WORLD_AND_PROGRESS.md §3/§4): touching it marks the secret
## as discovered. Discovery persists per level (the level framework records
## it); regular re-entry keeps it found. Grey-box trigger volume.
class_name SecretArea
extends Area2D

signal discovered(secret_area: SecretArea)

## Stable id used for persistence. Empty = not persisted.
@export var secret_id: String = ""

## True once discovered (applied from persisted state on level entry).
var discovered_already := false

var _visual: ColorRect


func _ready() -> void:
	_visual = get_node_or_null(^"Visual") as ColorRect
	body_entered.connect(_on_body_entered)
	if discovered_already:
		_apply_found_visual()


func _on_body_entered(body: Node) -> void:
	if discovered_already or body == null or not body.is_in_group("player"):
		return
	discovered_already = true
	_apply_found_visual()
	discovered.emit(self)


## Applies persisted discovered state: no signal, just the visual change.
func mark_discovered() -> void:
	discovered_already = true
	_apply_found_visual()


func _apply_found_visual() -> void:
	if _visual != null:
		_visual.modulate = Color(0.4, 0.8, 0.5, 1.0)