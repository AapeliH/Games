## Two attack slots (X/Y) with independent cooldowns and mana gating
## (COMBAT_SYSTEM.md §6). Activation order is the contract:
## slot check -> cooldown check -> mana check -> reject WITHOUT starting
## cooldown -> spend mana + start cooldown at activation -> execute.
## Slot contents are assigned from data (Feel Lab / inventory in M4).
class_name AttackSlots
extends Node

signal cast_started(slot: int, attack: AttackDefinition)
signal cast_rejected(slot: int, reason: String)

const SLOT_COUNT := 2

## Untyped on purpose: assigned at runtime by Feel Lab / inventory, never
## serialized in .tscn files.
var slot_definitions: Array = []
var owner_actor: Node2D
var stats: PlayerStats

var _cooldowns: Array[float] = [0.0, 0.0]


func _ready() -> void:
	owner_actor = get_parent() as Node2D
	if owner_actor == null:
		push_error("[AttackSlots] Parent is not a Node2D.")
	if owner_actor != null:
		stats = owner_actor.get_node_or_null(^"PlayerStats") as PlayerStats
	if stats == null:
		push_error("[AttackSlots] Sibling 'PlayerStats' not found under owner.")


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("attack_1"):
		try_attack(0)
	elif event.is_action_pressed("attack_2"):
		try_attack(1)


func _process(delta: float) -> void:
	for i: int in SLOT_COUNT:
		if _cooldowns[i] > 0.0:
			_cooldowns[i] = maxf(0.0, _cooldowns[i] - delta)


func attack_in(slot: int) -> AttackDefinition:
	if slot < 0 or slot >= SLOT_COUNT:
		return null
	if slot >= slot_definitions.size():
		return null
	return slot_definitions[slot] as AttackDefinition


func set_attack(slot: int, attack: AttackDefinition) -> void:
	while slot_definitions.size() <= slot:
		slot_definitions.append(null)
	slot_definitions[slot] = attack


func cooldown_remaining(slot: int) -> float:
	if slot < 0 or slot >= SLOT_COUNT:
		return 0.0
	return _cooldowns[slot]


## Returns true when the attack actually activated (mana spent, cooldown
## started, effect spawned).
func try_attack(slot: int) -> bool:
	var attack := attack_in(slot)
	if attack == null or stats == null or owner_actor == null:
		cast_rejected.emit(slot, "empty slot")
		return false
	if stats.is_blocking:
		# M3: holding block cancels attacks (AI_BUILD_INSTRUCTIONS.md).
		cast_rejected.emit(slot, "blocking")
		return false
	if _cooldowns[slot] > 0.0:
		cast_rejected.emit(slot, "on cooldown")
		return false
	if attack.category == AttackDefinition.Category.SPELL:
		if not stats.can_afford_mana(attack.mana_cost):
			# Rejected for mana: cooldown must NOT start (COMBAT_SYSTEM.md §6).
			cast_rejected.emit(slot, "insufficient mana")
			return false
		if not stats.spend_mana(attack.mana_cost):
			cast_rejected.emit(slot, "insufficient mana")
			return false
	_cooldowns[slot] = attack.cooldown
	cast_started.emit(slot, attack)
	_report_cast(owner_actor, attack)
	var direction := int(owner_actor.get("facing")) if owner_actor.get("facing") != null else 1
	AttackExecutor.execute(owner_actor, attack, direction if direction != 0 else 1)
	return true


func _report_cast(source: Node, attack: AttackDefinition) -> void:
	var service := get_tree().get_first_node_in_group("combat_service") as CombatService
	if service != null:
		service.report_cast(source, attack)