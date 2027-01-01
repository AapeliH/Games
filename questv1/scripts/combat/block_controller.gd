## M3 block controller: hold the `block` input to block incoming hits.
## Rules (COMBAT_SYSTEM.md §5 / AI_BUILD_INSTRUCTIONS.md M3):
## - blocking is GROUND ONLY and cancelled by hitstun
## - blocks apply block_move_speed_multiplier movement
## - attacks are rejected while blocking (AttackSlots checks is_blocking)
## - blocking NEVER grants invulnerability (Hurtbox is untouched here)
## - damage reduction itself lives in DamageCalculator via the Stat Engine
##   (block_reduction_pct), never read from gear directly
class_name BlockController
extends Node

@export var combat_balance: CombatBalance = preload("res://data/balance/combat_balance.tres")

var owner_actor: CharacterBody2D
var stats: PlayerStats


func _ready() -> void:
	owner_actor = get_parent() as CharacterBody2D
	if owner_actor == null:
		push_error("[BlockController] Parent is not a CharacterBody2D.")
	if owner_actor != null:
		stats = owner_actor.get_node_or_null(^"PlayerStats") as PlayerStats
	if stats == null:
		push_error("[BlockController] Sibling 'PlayerStats' not found under owner.")


func _physics_process(_delta: float) -> void:
	if owner_actor == null or stats == null:
		return
	var wanted: bool = Input.is_action_pressed("block")
	apply_block_state(resolve_block_state(wanted, owner_actor.is_on_floor(), owner_actor.input_enabled))


## Pure decision function so the rules are unit-testable without simulating
## input or physics. Returns the state to apply this frame.
static func resolve_block_state(wants_block: bool, on_floor: bool, input_enabled: bool) -> Dictionary:
	# Ground-only and cancelled by hitstun (AI_BUILD_INSTRUCTIONS.md M3).
	var blocking: bool = wants_block and on_floor and input_enabled
	return {
		"is_blocking": blocking,
		"can_block": on_floor,
	}


## Applies a resolve_block_state() dictionary to the actor.
func apply_block_state(state: Dictionary) -> void:
	if owner_actor == null or stats == null:
		return
	var blocking: bool = bool(state.get("is_blocking", false))
	stats.is_blocking = blocking
	stats.can_block = bool(state.get("can_block", true))
	# 40% move speed while blocking (COMBAT_SYSTEM.md §5).
	owner_actor.speed_multiplier = combat_balance.block_move_speed_multiplier if blocking else 1.0
