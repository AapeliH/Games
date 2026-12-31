## Player base stats (STATS_AND_DAMAGE.md §2) and movement constants.
class_name PlayerBalance
extends Resource

# Base stats (v1 stat list)
@export var max_health: int = 100
@export var max_mana: int = 50
@export var block_reduction_pct: float = 0.50
@export var crit_chance: float = 0.05
@export var crit_mult: float = 1.5

# Movement constants — PROPOSED placeholders for M1 (no confirmed values in docs yet).
@export var move_speed: float = 120.0
@export var jump_velocity: float = -300.0
@export var gravity: float = 900.0

# Jump feel constants (M1) — PROPOSED placeholders, tune via feel-testing.
@export_range(0.0, 0.5) var coyote_time: float = 0.10
@export_range(0.0, 0.5) var jump_buffer_time: float = 0.10
@export_range(0.0, 1.0) var jump_cut_multiplier: float = 0.45