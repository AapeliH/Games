## Combat Feel Lab: an M2 sandbox for tuning and reviewing combat feel
## WITHOUT touching code. Attack definitions per slot are swapped at runtime
## with Q/E (Attack 1) and Z/C (Attack 2) cycling a preset library.
## Debug HUD shows player state, slot state, and cast/hit feedback.
class_name CombatFeelLab
extends Node2D

const ATTACK_LIBRARY: Array[String] = [
	"res://data/attacks/a_sword_slash.tres",
	"res://data/attacks/a_heavy_smash.tres",
	"res://data/attacks/a_fireball.tres",
	"res://data/attacks/a_arcane_nova.tres",
	"res://data/attacks/a_mana_flood.tres",
]

## Dev hop target for the T key (M6 chest playtest; real routing lands in M7+).
const ARENA_SCENE := "res://scenes/levels/enemy_arena.tscn"

@export var player_scene: PackedScene = preload("res://scenes/actors/player/player.tscn")
@export var dummy_scene: PackedScene = preload("res://scenes/actors/dummies/dummy.tscn")
@export var enemy_scene: PackedScene = preload("res://scenes/actors/enemies/enemy.tscn")
## M3: data-driven spawns. Same definition as the enemy arena scene.
@export var enemy_spawn_config: EnemySpawnConfig = preload("res://data/enemies/spawn_feel_lab.tres")

var _player: PlayerActor
var _slots: AttackSlots
var _progression: ProgressionService
var _spawn_point: Marker2D
var _camera: FollowCamera
var _service: CombatService

var _def_index_1 := 0
var _def_index_2 := 2

var _stats_label: Label
var _slot_label: Label
var _feedback_label: Label
var _help_label: Label

var _feedback_text := ""
var _feedback_color := Color.WHITE
var _feedback_timer := 0.0
var _respawn_timer := 0.0


func _ready() -> void:
	add_to_group("feel_lab")
	_spawn_point = get_node_or_null(^"SpawnPoint") as Marker2D
	_camera = get_node_or_null(^"Camera2D") as FollowCamera
	_service = get_node_or_null(^"CombatService") as CombatService
	_stats_label = get_node_or_null(^"HUD/StatsLabel") as Label
	_slot_label = get_node_or_null(^"HUD/SlotLabel") as Label
	_feedback_label = get_node_or_null(^"HUD/FeedbackLabel") as Label
	_help_label = get_node_or_null(^"HUD/HelpLabel") as Label

	if _spawn_point == null:
		push_error("CombatFeelLab: missing SpawnPoint.")
		return
	if _service != null:
		_service.cast_rejected.connect(_on_cast_rejected)

	# Default loadout: Attack 1 = sword slash, Attack 2 = fireball.
	_player = player_scene.instantiate()
	add_child.call_deferred(_player)
	_player.global_position = _spawn_point.global_position
	if _camera != null:
		_camera.target = _player
	_spawn_dummies.call_deferred()
	_spawn_enemies.call_deferred()
	_apply_loadout.call_deferred()


func _spawn_dummies() -> void:
	# Three dummies at increasing defense so damage numbers can be compared.
	var layout := [
		{"x": 1680.0, "defense": 0},
		{"x": 2480.0, "defense": 25},
		{"x": 3280.0, "defense": 100},
	]
	for entry: Dictionary in layout:
		var dummy: Node2D = dummy_scene.instantiate()
		dummy.set(&"defense_override", int(entry["defense"]))
		add_child.call_deferred(dummy)
		dummy.global_position = Vector2(float(entry["x"]), 1280.0)


func _spawn_enemies() -> void:
	# M3 acceptance: one enemy definition reused across scenes, driven by
	# EnemySpawnConfig data (positions/facings), not code.
	if enemy_spawn_config == null or enemy_spawn_config.definition == null:
		return
	var def := enemy_spawn_config.definition
	var positions := enemy_spawn_config.positions
	if positions.is_empty():
		positions = [Vector2(4080.0, 1280.0)]
	for i: int in positions.size():
		var enemy: EnemyController = enemy_scene.instantiate()
		var facing: int = 1 if enemy_spawn_config.facings.is_empty() else \
			enemy_spawn_config.facings[i % enemy_spawn_config.facings.size()]
		enemy.setup(def, facing)
		enemy.global_position = positions[i]
		add_child(enemy)


func _apply_loadout() -> void:
	_player = get_node_or_null(^"Player") as PlayerActor
	if _player == null:
		return
	_slots = _player.slots
	_progression = _player.progression
	if _slots == null:
		push_error("CombatFeelLab: player has no AttackSlots.")
		return
	_slots.slot_definitions = [
		_load_attack(_def_index_1),
		_load_attack(_def_index_2),
	]
	_player.died.connect(_on_player_died)


func _load_attack(index: int) -> AttackDefinition:
	return load(ATTACK_LIBRARY[posmod(index, ATTACK_LIBRARY.size())]) as AttackDefinition


func _unhandled_input(event: InputEvent) -> void:
	# Slot cycling uses raw keys (not in the project input map on purpose:
	# these are lab-only debug bindings).
	var key := event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	match key.keycode:
		KEY_Q:
			_def_index_1 = posmod(_def_index_1 - 1, ATTACK_LIBRARY.size())
			_refresh_slot_defs()
		KEY_E:
			_def_index_1 = posmod(_def_index_1 + 1, ATTACK_LIBRARY.size())
			_refresh_slot_defs()
		KEY_Z:
			_def_index_2 = posmod(_def_index_2 - 1, ATTACK_LIBRARY.size())
			_refresh_slot_defs()
		KEY_C:
			_def_index_2 = posmod(_def_index_2 + 1, ATTACK_LIBRARY.size())
			_refresh_slot_defs()
		KEY_R:
			# Manual respawn of all dummies and enemies.
			for dummy: Node in get_tree().get_nodes_in_group("dummy"):
				if dummy.has_method("respawn"):
					dummy.respawn()
			for enemy: Node in get_tree().get_nodes_in_group("enemy"):
				if enemy.has_method("respawn"):
					enemy.respawn()
		KEY_T:
			# Dev hop to the Enemy Arena (M6 chest playtest); arena hops back.
			SceneRouter.change_mode(GameState.GameMode.ARENA, ARENA_SCENE)


func _refresh_slot_defs() -> void:
	if _slots == null:
		return
	_slots.slot_definitions = [
		_load_attack(_def_index_1),
		_load_attack(_def_index_2),
	]


func _process(delta: float) -> void:
	if _feedback_timer > 0.0:
		_feedback_timer -= delta
	_refresh_hud()
	if _respawn_timer > 0.0:
		_respawn_timer -= delta
		if _respawn_timer <= 0.0 and _player != null:
			_player.global_position = _spawn_point.global_position
			_player.respawn()


func _on_cast_rejected(_source: Node, reason: String) -> void:
	_feedback_text = "REJECTED: %s" % reason
	_feedback_color = Color(1.0, 0.4, 0.4)
	_feedback_timer = 1.2


func _on_player_died(_source: Node) -> void:
	_feedback_text = "YOU DIED - respawning..."
	_feedback_color = Color(1.0, 0.4, 0.4)
	_feedback_timer = 1.2
	_respawn_timer = 1.5


func _refresh_hud() -> void:
	if _stats_label != null and _player != null and _player.stats != null and _progression != null:
		var s := _player.stats
		_stats_label.text = "build %s\nHP %d/%d   MP %.0f/%d\nLv %d   XP %d/%d" % [
			BuildInfo.VERSION,
			int(ceil(s.health)), int(s.max_health()),
			s.mana, int(s.max_mana()),
			_progression.level, _progression.xp, _progression.xp_to_next(),
		]
	if _slot_label != null and _slots != null:
		var lines: Array[String] = []
		for i: int in 2:
			var attack := _slots.attack_in(i)
			var cd := _slots.cooldown_remaining(i)
			if attack == null:
				lines.append("[%d] (empty)" % (i + 1))
			else:
				var kind := "PHY" if attack.category == AttackDefinition.Category.PHYSICAL else "SPM %d" % attack.mana_cost
				var cd_text := "READY" if cd <= 0.0 else "cd %.2fs" % cd
				lines.append("[%d] %s  %s  %s" % [i + 1, attack.display_name, kind, cd_text])
		_slot_label.text = "\n".join(lines)
	if _feedback_label != null:
		_feedback_label.text = _feedback_text if _feedback_timer > 0.0 else ""
		_feedback_label.add_theme_color_override("font_color", _feedback_color)
	if _help_label != null:
		_help_label.text = "J/K attack   Q/E cycle Atk1   Z/C cycle Atk2   R reset dummies   T enemy arena\nDummies: DEF 0 / DEF 25 / DEF 100   F1 +XP  F2 kill  F3 heal  F5 save  F9 load"