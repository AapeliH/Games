## The single owner of player combat stats (STATS_AND_DAMAGE.md §3).
## Owns the StatEngine (base + modifiers), current health/mana, and mana
## regeneration. Every consumer (combat, UI, progression) reads from here;
## nothing outside the Stat Engine writes resolved stats.
class_name PlayerStats
extends Node

signal health_changed(current: float, maximum: float)
signal mana_changed(current: float, maximum: float)
signal mana_rejected(amount: int)
signal damaged(amount: int, source: Node)
signal died(source: Node)

## Stat keys managed through the engine.
const STAT_MAX_HEALTH := &"max_health"
const STAT_MAX_MANA := &"max_mana"
const STAT_ATTACK_POWER_PCT := &"attack_power_pct"
const STAT_DEFENSE := &"defense"
const STAT_BLOCK_REDUCTION := &"block_reduction_pct"
const STAT_CRIT_CHANCE := &"crit_chance"
const STAT_CRIT_MULT := &"crit_mult"
const STAT_MOVE_SPEED_PCT := &"move_speed_pct"

@export var balance: PlayerBalance = preload("res://data/balance/player_balance.tres")
@export var combat_balance: CombatBalance = preload("res://data/balance/combat_balance.tres")

var engine: StatEngine
var health: float = 0.0
var mana: float = 0.0

## Block state. Set by the block controller (M3); tests/Feel Lab may toggle.
var is_blocking: bool = false
## Ground-only / stun rules will gate this in M3.
var can_block: bool = true

var _time_since_spend := 0.0


func _ready() -> void:
	engine = StatEngine.new()
	engine.name = "StatEngine"
	add_child(engine)
	_init_base_stats()
	health = max_health()
	mana = max_mana()


func _init_base_stats() -> void:
	engine.set_base_stat(STAT_MAX_HEALTH, balance.max_health)
	engine.set_base_stat(STAT_MAX_MANA, balance.max_mana)
	engine.set_base_stat(STAT_ATTACK_POWER_PCT, 0.0)
	engine.set_base_stat(STAT_DEFENSE, 0.0)
	engine.set_base_stat(STAT_BLOCK_REDUCTION, balance.block_reduction_pct)
	engine.set_base_stat(STAT_CRIT_CHANCE, balance.crit_chance)
	engine.set_base_stat(STAT_CRIT_MULT, balance.crit_mult)
	engine.set_base_stat(STAT_MOVE_SPEED_PCT, 0.0)


func _process(delta: float) -> void:
	_time_since_spend += delta
	var mx := max_mana()
	if _time_since_spend >= combat_balance.mana_regen_delay and mana < mx:
		mana = minf(mx, mana + combat_balance.mana_regen_per_sec * delta)
		mana_changed.emit(mana, mx)


func max_health() -> float:
	return engine.get_resolved(STAT_MAX_HEALTH)


func max_mana() -> float:
	return engine.get_resolved(STAT_MAX_MANA)


func get_attack_power_pct() -> float:
	return engine.get_resolved(STAT_ATTACK_POWER_PCT)


func get_defense() -> float:
	return engine.get_resolved(STAT_DEFENSE)


func get_block_reduction_pct() -> float:
	return engine.get_resolved(STAT_BLOCK_REDUCTION)


func get_crit_chance() -> float:
	return engine.get_resolved(STAT_CRIT_CHANCE)


func get_crit_mult() -> float:
	return engine.get_resolved(STAT_CRIT_MULT)


func can_afford_mana(amount: int) -> bool:
	return amount >= 0 and mana >= amount


## Deducts mana at spell activation (STATS_AND_DAMAGE.md §6).
## Returns false (and changes nothing) when mana is insufficient; the
## mana_rejected signal lets the HUD show "insufficient mana" feedback.
func spend_mana(amount: int) -> bool:
	if not can_afford_mana(amount):
		mana_rejected.emit(amount)
		return false
	mana -= amount
	_time_since_spend = 0.0
	mana_changed.emit(mana, max_mana())
	return true


## Applies resolved damage. Returns the amount actually removed.
func apply_damage(amount: int, source: Node = null) -> int:
	var dealt: int = clampi(amount, 0, int(ceil(health)))
	health = maxf(0.0, health - float(dealt))
	health_changed.emit(health, max_health())
	damaged.emit(dealt, source)
	if health <= 0.0:
		died.emit(source)
	return dealt


## Level-up rule: fully restores health and mana (STATS_AND_DAMAGE.md §8).
func restore_all() -> void:
	health = max_health()
	mana = max_mana()
	health_changed.emit(health, max_health())
	mana_changed.emit(mana, max_mana())


## Restores health up to the current max (health potions, M4).
func heal(amount: float) -> void:
	if amount <= 0.0:
		return
	health = minf(max_health(), health + amount)
	health_changed.emit(health, max_health())


## Restores mana up to the current max (mana potions, M4).
func restore_mana(amount: float) -> void:
	if amount <= 0.0:
		return
	mana = minf(max_mana(), mana + amount)
	_time_since_spend = 0.0
	mana_changed.emit(mana, max_mana())
