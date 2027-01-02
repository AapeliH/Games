## Touch volume: when a body in group "player" enters, this becomes the
## respawn point and emits `reached`. Activation is session-only and resets
## on every level entry (WORLD_AND_PROGRESS.md §4/§5); `checkpoint_id` is
## for debug/status display, not persistence.
class_name Checkpoint
extends Area2D

signal reached(body: Node2D)

## Optional stable id for status display. Not persisted.
@export var checkpoint_id: String = ""


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		reached.emit(body)