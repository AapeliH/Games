## Touch volume hazard. M1: emits `triggered` and lets the level script
## handle respawn. Damage wiring arrives with a later milestone.
class_name Hazard
extends Area2D

signal triggered(body: Node2D)


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		triggered.emit(body)