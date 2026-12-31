## Touch volume: when a body in group "player" enters, this becomes the
## respawn point and emits `reached`.
class_name Checkpoint
extends Area2D

signal reached(body: Node2D)


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		reached.emit(body)