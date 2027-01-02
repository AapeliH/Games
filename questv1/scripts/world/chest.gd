## Chest / container (LOOT_AND_ECONOMY.md §10): single-open. First player
## contact rolls its LootTable (chest chances from RarityConfig) and spawns
## the result as a world pickup at the chest's position. Opened state is
## persisted per level by the level framework (M7, WORLD_AND_PROGRESS.md §3).
class_name Chest
extends Area2D

signal opened(chest: Chest)

## Stable id used for persistence ("stay opened"). Empty = not persisted.
@export var chest_id: String = ""
@export var loot_table: LootTable

## True once opened; further contacts do nothing.
var is_open := false

var _visual: ColorRect


func _ready() -> void:
	_visual = get_node_or_null(^"Visual") as ColorRect
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if is_open or body == null or not body.is_in_group("player"):
		return
	open_chest(body)


## Applies persisted opened state on level entry: darkened, no drop, no
## signal. Idempotent and safe to call before or after _ready().
func mark_opened_without_drop() -> void:
	is_open = true
	if _visual != null:
		_visual.modulate = Color(0.45, 0.35, 0.25, 1.0)


## Rolls and spawns the drop. Returns true when this call opened the chest.
## Exposed for headless tests (same path as physics contact).
func open_chest(player: Node) -> bool:
	if is_open:
		return false
	is_open = true
	if _visual != null:
		_visual.modulate = Color(0.45, 0.35, 0.25, 1.0)
	opened.emit(self)
	if loot_table == null:
		push_warning("Chest: no loot_table assigned; nothing to drop.")
		return true
	var roller := LootSpawner.build_roller(player)
	LootSpawner.roll_and_spawn(loot_table, roller, global_position, get_parent())
	return true