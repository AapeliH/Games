## Chest / container (LOOT_AND_ECONOMY.md §10): single-open. First player
## contact rolls its LootTable (chest chances from RarityConfig) and spawns
## the result as a world pickup at the chest's position. Grey-box visual
## change on open; persistence of opened state is deferred to M7 (saves).
class_name Chest
extends Area2D

@export var loot_table: LootTable

## True once opened; further contacts do nothing.
var opened := false

var _visual: ColorRect


func _ready() -> void:
	_visual = get_node_or_null(^"Visual") as ColorRect
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node) -> void:
	if opened or body == null or not body.is_in_group("player"):
		return
	open_chest(body)


## Rolls and spawns the drop. Returns true when this call opened the chest.
## Exposed for headless tests (same path as physics contact).
func open_chest(player: Node) -> bool:
	if opened:
		return false
	opened = true
	if _visual != null:
		_visual.modulate = Color(0.45, 0.35, 0.25, 1.0)
	if loot_table == null:
		push_warning("Chest: no loot_table assigned; nothing to drop.")
		return true
	var roller := LootSpawner.build_roller(player)
	LootSpawner.roll_and_spawn(loot_table, roller, global_position, get_parent())
	return true