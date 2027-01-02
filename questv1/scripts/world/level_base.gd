## Reusable adventure-level framework (AI_BUILD_INSTRUCTIONS.md M7).
## Applies WORLD_AND_PROGRESS.md rules on level entry/exit:
##   - regular enemies respawn every entry; persistent (boss) enemies stay
##     defeated once flagged (spawn configs for them are skipped)
##   - chests stay opened, secrets stay discovered, level flags stay set
##     (all via LevelProgressState persisted by SaveService)
##   - checkpoint activation is session-only and resets on entry
##   - death restarts at the last activated checkpoint (or level entry)
##     with full health/mana and no loss
## Levels extend this or place its child node types (Checkpoint, Chest,
## SecretArea, Hazard, LevelExit) and get the wiring for free.
class_name LevelBase
extends Node2D

@export var level_id: String = ""
@export var player_scene: PackedScene = preload("res://scenes/actors/player/player.tscn")
@export var enemy_scene: PackedScene = preload("res://scenes/actors/enemies/enemy.tscn")
## Spawn placements for this level. Applied as-is (scene_id filtering is
## for the legacy lookup path; explicit exports win).
@export var spawn_configs: Array[EnemySpawnConfig] = []

## Permanent progress for this level, loaded on entry, written on change.
var progress: LevelProgressState

var _player: PlayerActor
var _respawn_marker: Marker2D
var _respawn_timer := 0.0


func _ready() -> void:
	if level_id.is_empty():
		push_error("LevelBase: level_id is empty; progress cannot persist.")
	progress = _load_progress()
	var spawn_point := get_node_or_null(^"SpawnPoint") as Marker2D
	if spawn_point == null:
		push_error("LevelBase: missing SpawnPoint marker.")
		return
	# Session-only: checkpoint activation resets on every level entry.
	_respawn_marker = spawn_point
	_wire_checkpoints()
	_wire_hazards()
	_wire_secrets()
	_wire_chests()
	_wire_exits()
	_spawn_enemies()
	_player = player_scene.instantiate()
	_player.global_position = spawn_point.global_position
	add_child.call_deferred(_player)
	var camera := get_node_or_null(^"Camera2D") as FollowCamera
	if camera != null:
		camera.target = _player
	if _player != null:
		_player.died.connect(_on_player_died)


func _process(delta: float) -> void:
	if _respawn_timer > 0.0:
		_respawn_timer -= delta
		if _respawn_timer <= 0.0 and _player != null:
			# Death rules (WORLD_AND_PROGRESS.md §5): checkpoint restart,
			# full restore, no loss - respawn() already restores stats and
			# nothing touches inventory or gold.
			if _respawn_marker != null:
				_player.global_position = _respawn_marker.global_position
			_player.respawn()


## ---------------------------------------------------------------- enemies

func _spawn_enemies() -> void:
	for config: EnemySpawnConfig in spawn_configs:
		if config == null or config.definition == null:
			push_warning("LevelBase: empty spawn config entry; skipped.")
			continue
		var def := config.definition
		if def.persistent and progress.is_persistent_defeated(def.get_persistent_id()):
			# Boss/persistent enemies stay defeated once flagged (§4).
			continue
		var positions := config.positions
		if positions.is_empty():
			positions = [Vector2.ZERO]
		for i: int in positions.size():
			var enemy: EnemyController = enemy_scene.instantiate()
			var facing: int = 1 if config.facings.is_empty() else \
				config.facings[i % config.facings.size()]
			enemy.setup(def, facing)
			enemy.global_position = positions[i]
			enemy.defeated.connect(_on_enemy_defeated.bind(def))
			add_child(enemy)


func _on_enemy_defeated(_enemy: Node, _source: Node, def: EnemyDefinition) -> void:
	if def.persistent:
		progress.mark_persistent_defeated(def.get_persistent_id())
		_persist_progress()


## ---------------------------------------------------------------- checkpoints

func _wire_checkpoints() -> void:
	for node in find_children("*", "Checkpoint"):
		var checkpoint := node as Checkpoint
		if checkpoint != null:
			checkpoint.reached.connect(_on_checkpoint_reached.bind(checkpoint))


func _on_checkpoint_reached(_body: Node2D, checkpoint: Checkpoint) -> void:
	# The entering Checkpoint becomes the respawn point; the most recently
	# touched checkpoint wins, matching the sandbox behaviour.
	var marker := checkpoint.get_node_or_null(^"RespawnMarker") as Marker2D
	if marker != null:
		_respawn_marker = marker
		if not checkpoint.checkpoint_id.is_empty():
			progress.checkpoint_id = checkpoint.checkpoint_id


## ---------------------------------------------------------------- hazards

func _wire_hazards() -> void:
	for node in find_children("*", "Hazard"):
		var hazard := node as Hazard
		if hazard != null:
			hazard.triggered.connect(_on_hazard_triggered)


func _on_hazard_triggered(_body: Node2D) -> void:
	# Hazards route through the normal death rules (§5): the player dies,
	# then restarts at the checkpoint with full restore and no loss.
	if _player != null and _player.stats != null and _player.stats.health > 0.0:
		_player.stats.apply_damage(int(_player.stats.max_health()) + 1, null)


## ---------------------------------------------------------------- secrets

func _wire_secrets() -> void:
	for node in find_children("*", "SecretArea"):
		var secret := node as SecretArea
		if secret == null:
			continue
		if not secret.secret_id.is_empty() and progress.is_secret_found(secret.secret_id):
			secret.mark_discovered()
		secret.discovered.connect(_on_secret_discovered)


func _on_secret_discovered(secret: SecretArea) -> void:
	if not secret.secret_id.is_empty():
		progress.mark_secret_found(secret.secret_id)
		_persist_progress()


## ---------------------------------------------------------------- chests

func _wire_chests() -> void:
	for node in find_children("*", "Chest"):
		var chest := node as Chest
		if chest == null:
			continue
		if not chest.chest_id.is_empty() and progress.is_chest_opened(chest.chest_id):
			chest.mark_opened_without_drop()
		chest.opened.connect(_on_chest_opened)


func _on_chest_opened(chest: Chest) -> void:
	if not chest.chest_id.is_empty():
		progress.mark_chest_opened(chest.chest_id)
		_persist_progress()


## ---------------------------------------------------------------- exits

func _wire_exits() -> void:
	for node in find_children("*", "LevelExit"):
		var exit_node := node as LevelExit
		if exit_node != null:
			exit_node.exit_reached.connect(_on_exit_reached)


func _on_exit_reached(exit_node: LevelExit) -> void:
	if not exit_node.target_scene.is_empty():
		SceneRouter.change_mode(exit_node.target_mode, exit_node.target_scene)


## ---------------------------------------------------------------- player death

func _on_player_died(_source: Node) -> void:
	_respawn_timer = 1.5


## ---------------------------------------------------------------- persistence

func _load_progress() -> LevelProgressState:
	var state: Dictionary = SaveService.load_game()
	var levels: Variant = state.get("levels", {})
	if levels is Dictionary and (levels as Dictionary).has(level_id):
		return LevelProgressState.from_dict((levels as Dictionary)[level_id])
	return LevelProgressState.new(level_id)


func _persist_progress() -> void:
	if level_id.is_empty():
		return
	var state: Dictionary = SaveService.load_game()
	var levels: Variant = state.get("levels", {})
	if not (levels is Dictionary):
		levels = {}
		state["levels"] = levels
	(levels as Dictionary)[level_id] = progress.to_dict()
	SaveService.save_game(state)