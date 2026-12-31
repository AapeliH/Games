## XP / level progression (STATS_AND_DAMAGE.md §8, replaces skill tree in v1).
## Owns level + XP; applies per-level growth to the PlayerStats StatEngine and
## fully restores health/mana on level up. Level cap from CombatBalance.
class_name ProgressionService
extends Node

signal leveled_up(new_level: int)
signal xp_changed(xp: int, xp_to_next: int)

@export var combat_balance: CombatBalance = preload("res://data/balance/combat_balance.tres")

var stats: PlayerStats
var level: int = 1
var xp: int = 0


func _ready() -> void:
	stats = get_node_or_null(^"../PlayerStats") as PlayerStats
	if stats == null:
		push_error("[ProgressionService] Sibling 'PlayerStats' not found under player.")


func xp_to_next() -> int:
	return combat_balance.level_xp_base * level


func is_max_level() -> bool:
	return level >= combat_balance.level_cap


func add_xp(amount: int) -> void:
	if amount <= 0 or is_max_level():
		return
	xp += amount
	while level < combat_balance.level_cap and xp >= xp_to_next():
		xp -= xp_to_next()
		_apply_level_growth()
		leveled_up.emit(level)
	xp_changed.emit(xp, xp_to_next())


## One level of growth: +health, +mana, +attack_power (all from CombatBalance).
func _apply_level_growth() -> void:
	level += 1
	stats.engine.bump_base_stat(PlayerStats.STAT_MAX_HEALTH, combat_balance.level_health_gain)
	stats.engine.bump_base_stat(PlayerStats.STAT_MAX_MANA, combat_balance.level_mana_gain)
	stats.engine.bump_base_stat(PlayerStats.STAT_ATTACK_POWER_PCT, combat_balance.level_attack_gain)
	stats.restore_all()


## Save integration (SaveService "progression" section).
func build_state() -> Dictionary:
	return {"character_level": level, "xp": xp}


## Restores level/XP from save data, replaying base-stat growth from level 1.
func apply_state(state: Dictionary) -> void:
	while level > 1:
		level -= 1
		stats.engine.bump_base_stat(PlayerStats.STAT_MAX_HEALTH, -combat_balance.level_health_gain)
		stats.engine.bump_base_stat(PlayerStats.STAT_MAX_MANA, -combat_balance.level_mana_gain)
		stats.engine.bump_base_stat(PlayerStats.STAT_ATTACK_POWER_PCT, -combat_balance.level_attack_gain)
	var target_level: int = clampi(int(state.get("character_level", 1)), 1, combat_balance.level_cap)
	while level < target_level:
		_apply_level_growth()
	xp = maxi(0, int(state.get("xp", 0)))
	stats.restore_all()
	leveled_up.emit(level)
	xp_changed.emit(xp, xp_to_next())
