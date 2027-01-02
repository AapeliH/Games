## World pickup (LOOT_AND_ECONOMY.md §12): auto-collected on player contact,
## no button press. Gear goes to the InventoryService — a rejected pickup
## (full inventory) is NOT consumed and stays in the world. Gold goes to the
## player's EconomyService. Gear shows a name toast in its rarity colour.
## Pickups expire after EconomyBalance.pickup_expire_sec (60s in v1;
## quest/boss drops never expire — not applicable to v1 sources).
class_name Pickup
extends Area2D

signal collected

enum Kind { ITEM, GOLD }

const RARITY_COLORS := {
	"common": Color(0.92, 0.92, 0.92),
	"magic": Color(0.35, 0.55, 1.0),
}

## Seconds until this pickup expires (set from EconomyBalance by callers that
## want the configured value; the default matches the balance constant).
@export var expire_sec: float = 60.0

var kind: int = Kind.ITEM
var item_instance: ItemInstance
var gold_amount: int = 0

var _collected := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	if expire_sec > 0.0 and is_inside_tree():
		get_tree().create_timer(expire_sec).timeout.connect(_expire)


func _on_body_entered(body: Node) -> void:
	if _collected or not body.is_in_group("player"):
		return
	try_collect(body)


## Attempts collection against `body` (must be the player node). Returns true
## when the pickup was consumed. Exposed for headless tests: physics contact
## and a direct call take the exact same path.
func try_collect(body: Node) -> bool:
	if _collected or body == null or not body.is_in_group("player"):
		return false
	match kind:
		Kind.GOLD:
			var economy := body.get_node_or_null(^"EconomyService") as EconomyService
			if economy == null:
				push_warning("Pickup: player has no EconomyService; gold pickup stays.")
				return false
			economy.earn(gold_amount)
			_consume()
			return true
		Kind.ITEM:
			var inventory := body.get_node_or_null(^"InventoryService") as InventoryService
			if inventory == null:
				push_warning("Pickup: player has no InventoryService; item pickup stays.")
				return false
			if not inventory.add_instance(item_instance):
				return false # rejected: stays in the world, nothing consumed
			_show_toast(inventory)
			_consume()
			return true
	return false


func _consume() -> void:
	_collected = true
	collected.emit()
	queue_free()


func _expire() -> void:
	if not _collected:
		queue_free()


## Floating name label in the rarity colour (white common / blue magic),
## parented to the world so it survives the pickup being freed.
func _show_toast(inventory: InventoryService) -> void:
	var parent := get_parent()
	if parent == null or item_instance == null:
		return
	var definition: ItemDefinition = inventory.item_database.get_item(item_instance.base_id)
	var label := Label.new()
	label.text = definition.display_name if definition != null else item_instance.base_id
	label.modulate = RARITY_COLORS.get(item_instance.rarity, Color.WHITE)
	label.z_index = 10
	parent.add_child(label)
	label.global_position = global_position + Vector2(-60.0, -72.0)
	var tween := label.create_tween()
	tween.set_parallel(true)
	tween.tween_property(label, "position:y", label.position.y - 36.0, 1.0)
	tween.tween_property(label, "modulate:a", 0.0, 1.0).set_delay(0.4)
	tween.chain().tween_callback(label.queue_free)