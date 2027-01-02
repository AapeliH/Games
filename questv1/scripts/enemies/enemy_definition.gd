## Data-driven enemy definition (M3, AI_BUILD_INSTRUCTIONS.md §8).
## One definition per enemy type; the wanderer (`wanderer_1`) is the only
## v1 enemy (ART_AND_VISUALS.md §4). Content is data, never code: all AI
## tunables live here, instances live in data/enemies/*.tres.
## Enemy combat uses the same contracts as the player: PlayerStats +
## Hurtbox + take_hit() + AttackExecutor for attacks.
class_name EnemyDefinition
extends Resource

@export var id: String = ""
@export var display_name: String = ""

@export_group("Stats")
@export var max_health: int = 40
## Feeds STAT_DEFENSE (DamageCalculator: raw * k / (k + defense)).
@export var defense: int = 0
## XP granted to the player when this enemy is defeated.
@export var xp_reward: int = 25

@export_group("Movement")
## Chase speed in px/s (wander uses wander_speed_fraction of this).
@export var move_speed: float = 280.0
## Wander speed as a fraction of move_speed (0..1).
@export_range(0.0, 1.0) var wander_speed_fraction: float = 0.4

@export_group("AI")
## Distance at which the enemy starts chasing the player.
@export var aggro_radius: float = 560.0
## Distance at which it stops chasing and attacks.
@export var attack_range: float = 112.0
## Telegraph/windup before the attack lands (visible cue, data-tunable).
@export var telegraph_duration: float = 0.4
## Minimum delay between attacks once in range.
@export var attack_cooldown: float = 1.0

@export_group("Attack")
## The attack this enemy uses, resolved through AttackExecutor exactly
## like a player attack. Required (validated at boot).
@export var attack: AttackDefinition = null

@export_group("Loot")
## Drop table rolled on death (LOOT_AND_ECONOMY.md §10). Null = no drops.
@export var loot_table: LootTable = null

@export_group("Persistence")
## Persistent enemies (bosses, guardians) stay defeated once beaten
## (WORLD_AND_PROGRESS.md §4). Regular enemies ignore this and respawn
## on every level entry.
@export var persistent: bool = false

## Id used for the defeat flag. Empty falls back to `id`.
@export var persistent_id: String = ""


## The stable id the level framework records on defeat.
func get_persistent_id() -> String:
	return persistent_id if not persistent_id.is_empty() else id
