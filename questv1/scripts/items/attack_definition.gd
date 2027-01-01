## Data-driven attack definition (COMBAT_SYSTEM.md §5).
## One definition per weapon/spell attack. No executable code in data —
## a controlled set of effect types only (ARCHITECTURE.md).
class_name AttackDefinition
extends Resource

enum Category { PHYSICAL, SPELL }
enum EffectType { MELEE_HITBOX, PROJECTILE, AREA }

@export var id: String = ""
@export var display_name: String = ""

@export_group("Classification")
## Physical = no mana; Spell = mana cost deducted at activation.
@export var category: Category = Category.PHYSICAL
@export var effect_type: EffectType = EffectType.MELEE_HITBOX

@export_group("Damage")
@export var base_damage: int = 10

@export_group("Resources")
## Cooldown starts at activation (start of startup), not on hit (§6).
@export var cooldown: float = 0.5
## Zero for physical attacks (enforced by the content validator).
@export var mana_cost: int = 0

@export_group("Timing (seconds)")
@export var startup: float = 0.08
@export var active: float = 0.10
@export var recovery: float = 0.15

@export_group("Hit shape")
## Melee: offset from actor center; X is scaled by facing direction.
@export var hitbox_offset: Vector2 = Vector2(56.0, -32.0)
@export var hitbox_size: Vector2 = Vector2(88.0, 88.0)
## Projectile parameters.
@export var projectile_speed: float = 1120.0
@export var projectile_lifetime: float = 1.2
## Area effect radius in px around the actor.
@export var area_radius: float = 192.0

@export_group("Hit reaction")
## Knockback impulse (STATS_AND_DAMAGE.md §7); X scaled by hit direction.
@export var knockback_x: float = 360.0
@export var knockback_y: float = -200.0
@export var hitstun_duration: float = 0.15
## Unblockable attacks ignore block entirely (§5).
@export var blockable: bool = true
## Hits per target per activation; 1 = one hit per attack per target (§6).
@export var multi_hit: int = 1
