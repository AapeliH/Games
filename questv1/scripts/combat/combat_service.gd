## Per-scene combat coordination hub (M2): typed signal hub for HUD, debug
## tools, and later enemies. Owns NO rules — rules live in StatEngine,
## DamageCalculator, and AttackSlots (COMBAT_SYSTEM.md §7 boundaries).
## Found by hit resolution via group "combat_service"; optional per scene.
class_name CombatService
extends Node

signal cast_started(source: Node, attack: AttackDefinition)
signal cast_rejected(source: Node, reason: String)
signal hit_landed(source: Node, target: Node, damage: int, blocked: bool, crit: bool)
signal actor_damaged(target: Node, amount: int, source: Node)
signal actor_defeated(target: Node, source: Node)

## Counters for debug HUD.
var casts := 0
var hits := 0


func _ready() -> void:
	add_to_group("combat_service")


func report_cast(source: Node, attack: AttackDefinition) -> void:
	casts += 1
	cast_started.emit(source, attack)


func report_rejection(source: Node, reason: String) -> void:
	cast_rejected.emit(source, reason)


func report_hit(source: Node, target: Node, attack: AttackDefinition, result: Dictionary) -> void:
	hits += 1
	var damage := int(result.get("damage", 0))
	hit_landed.emit(source, target, damage, bool(result.get("blocked", false)), bool(result.get("crit", false)))
	actor_damaged.emit(target, damage, source)
