## Tunable combat constants (STATS_AND_DAMAGE.md §4, §5, §8).
## All values are proposed/tunable per the docs — adjust here, never in code.
class_name CombatBalance
extends Resource

# Damage formula
@export var defense_k: float = 100.0
@export var min_damage: int = 1

# Blocking
@export var block_cap: float = 0.75
@export var block_move_speed_multiplier: float = 0.40

# Hit reactions
@export var post_hit_invuln: float = 0.25

# Mana regeneration
@export var mana_regen_per_sec: float = 2.0
@export var mana_regen_delay: float = 3.0

# Level-up growth (replaces skill tree in v1)
@export var level_xp_base: int = 100
@export var level_health_gain: int = 10
@export var level_mana_gain: int = 5
@export var level_attack_gain: float = 0.01
@export var level_cap: int = 10