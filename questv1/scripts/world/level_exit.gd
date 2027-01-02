## Level exit trigger (AI_BUILD_INSTRUCTIONS.md M7): player contact emits
## `exit_reached`; the owning LevelBase performs the SceneRouter hop. An
## exit is optional data — empty target_scene just emits (dev levels).
class_name LevelExit
extends Area2D

signal exit_reached(level_exit: LevelExit)

## Scene to load on exit. Empty = emit only, no routing.
@export var target_scene: String = ""

## Mode passed to SceneRouter with the target scene.
@export var target_mode: GameState.GameMode = GameState.GameMode.ADVENTURE_LEVEL


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if body == null or not body.is_in_group("player"):
		return
	exit_reached.emit(self)