## M3 Enemy Arena: the SECOND scene proving the reuse acceptance criterion
## from AI_BUILD_INSTRUCTIONS.md §8 - one EnemyDefinition (wanderer_1) used
## in both the Combat Feel Lab and this scene, via a separate
## EnemySpawnConfig (data/enemies/spawn_enemy_arena.tres).
## Grey-box per ART_AND_VISUALS.md (placeholders until real art lands).
class_name EnemyArena
extends Node2D

## Dev hop target for the T key (mirror of the Feel Lab's T key).
const FEEL_LAB_SCENE := "res://scenes/levels/combat_feel_lab.tscn"

@export var player_scene: PackedScene = preload("res://scenes/actors/player/player.tscn")
@export var enemy_scene: PackedScene = preload("res://scenes/actors/enemies/enemy.tscn")
@export var enemy_spawn_config: EnemySpawnConfig = preload("res://data/enemies/spawn_enemy_arena.tres")
@export var chest_scene: PackedScene = preload("res://scenes/world/chest.tscn")
@export var chest_table: LootTable = preload("res://data/loot_tables/lt_chest_common.tres")
@export var chest_position: Vector2 = Vector2(2100.0, 1100.0)

var _player: PlayerActor
var _spawn_point: Marker2D
var _camera: FollowCamera
var _status_label: Label
var _respawn_timer := 0.0


func _ready() -> void:
	_spawn_point = get_node_or_null(^"SpawnPoint") as Marker2D
	_camera = get_node_or_null(^"Camera2D") as FollowCamera
	_status_label = get_node_or_null(^"HUD/StatusLabel") as Label
	if _spawn_point == null:
		push_error("EnemyArena: missing SpawnPoint.")
		return
	_player = player_scene.instantiate()
	_player.global_position = _spawn_point.global_position
	add_child.call_deferred(_player)
	if _camera != null:
		_camera.target = _player
	_spawn_enemies.call_deferred()
	_spawn_chest.call_deferred()
	if _player != null:
		_player.died.connect(_on_player_died)


func _spawn_enemies() -> void:
	if enemy_spawn_config == null or enemy_spawn_config.definition == null:
		push_error("EnemyArena: enemy_spawn_config or its definition is missing.")
		return
	var def := enemy_spawn_config.definition
	var positions := enemy_spawn_config.positions
	if positions.is_empty():
		positions = [Vector2(2400.0, 1280.0)]
	for i: int in positions.size():
		var enemy: EnemyController = enemy_scene.instantiate()
		var facing: int = 1 if enemy_spawn_config.facings.is_empty() else \
			enemy_spawn_config.facings[i % enemy_spawn_config.facings.size()]
		enemy.setup(def, facing)
		enemy.global_position = positions[i]
		enemy.defeated.connect(_on_enemy_defeated)
		add_child(enemy)


## Single chest for M6 playtesting (loot/container vertical slice); walk
## into it to roll lt_chest_common and pick up the drop.
func _spawn_chest() -> void:
	if chest_scene == null:
		return
	var chest: Chest = chest_scene.instantiate()
	chest.loot_table = chest_table
	chest.global_position = chest_position
	add_child(chest)


func _unhandled_input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	match key.keycode:
		KEY_R:
			# Respawn all defeated enemies for another round.
			for enemy: Node in get_tree().get_nodes_in_group("enemy"):
				if enemy.has_method("respawn"):
					enemy.respawn()
		KEY_T:
			# Dev hop back to the Combat Feel Lab (mirror of its T key).
			SceneRouter.change_mode(GameState.GameMode.ARENA, FEEL_LAB_SCENE)


func _process(delta: float) -> void:
	_refresh_status()
	if _respawn_timer > 0.0:
		_respawn_timer -= delta
		if _respawn_timer <= 0.0 and _player != null:
			_player.global_position = _spawn_point.global_position
			_player.respawn()


func _refresh_status() -> void:
	if _status_label == null:
		return
	var alive := 0
	for _e: Node in get_tree().get_nodes_in_group("enemy"):
		var enemy := _e as EnemyController
		if enemy != null and enemy.stats != null and enemy.stats.health > 0.0:
			alive += 1
	_status_label.text = "Enemies alive: %d\nR respawn enemies\nT back to Feel Lab\nChest: far east (~2100, 1100)" % alive


func _on_enemy_defeated(_enemy: Node, _source: Node) -> void:
	# XP grant is handled by the enemy itself (EnemyDefinition.xp_reward).
	pass


func _on_player_died(_source: Node) -> void:
	_respawn_timer = 1.5