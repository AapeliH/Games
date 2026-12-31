## Grey-box movement sandbox level root.
## Self-wires checkpoints, hazards, and the follow camera.
## Handles spawn placement and hazard/checkpoint respawns.
class_name SandboxLevel
extends Node2D

@export var player_scene: PackedScene
@export var spawn_point: Marker2D
@export var camera: FollowCamera

var _respawn_point: Marker2D
var _player: Node2D


func _ready() -> void:
	# Defensive: node-typed exports assigned via NodePath only resolve when the
	# .tscn [node] header declares them in node_paths=; fall back to lookup so a
	# hand-edited scene cannot silently fail.
	if spawn_point == null:
		spawn_point = get_node_or_null(^"SpawnPoint") as Marker2D
	if camera == null:
		camera = get_node_or_null(^"Camera2D") as FollowCamera
	if spawn_point == null:
		push_error("SandboxLevel: @export spawn_point is null (expected Marker2D 'SpawnPoint').")
		return
	_respawn_point = spawn_point
	for node in find_children("*", "Checkpoint"):
		(node as Checkpoint).reached.connect(_on_checkpoint_reached.bind(node))
	for node in find_children("*", "Hazard"):
		(node as Hazard).triggered.connect(_on_hazard_triggered)
	_player = player_scene.instantiate()
	add_child.call_deferred(_player)
	_player.global_position = spawn_point.global_position
	if camera != null:
		camera.target = _player


func _on_checkpoint_reached(_body: Node2D, checkpoint: Node) -> void:
	var marker := checkpoint.get_node_or_null("RespawnMarker")
	if marker is Marker2D:
		_respawn_point = marker as Marker2D


func _on_hazard_triggered(_body: Node2D) -> void:
	_respawn_player()


func _unhandled_input(event: InputEvent) -> void:
	# Quick manual respawn for feel-testing.
	if event.is_action_pressed("quick_prev"):
		_respawn_player()


func _respawn_player() -> void:
	if _player == null or _respawn_point == null:
		return
	_player.global_position = _respawn_point.global_position
	if _player.has_method("reset_motion"):
		_player.reset_motion()
