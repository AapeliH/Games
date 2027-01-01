## Base item definition (LOOT_AND_ECONOMY.md §4-§5). One data file per base
## item: identity, category, equipment behaviour, and value. Items never
## carry executable code — weapons/spells reference an AttackDefinition.
class_name ItemDefinition
extends Resource

enum Category { WEAPON, SPELL, ARMOR, CONSUMABLE }
enum ConsumableEffect { HEALTH, MANA }

@export var id: String = ""
@export var display_name: String = ""

@export_group("Classification")
@export var category: Category = Category.WEAPON

@export_group("Weapon / Spell")
## Weapons reference a PHYSICAL AttackDefinition, spells a SPELL one
## (LOOT_AND_ECONOMY.md §4; enforced by the content validator).
@export var attack: AttackDefinition = null

@export_group("Armor")
## Flat defense contribution.
@export var defense: int = 0
## Block contribution as a fraction (0.03 = +3%), added to block_reduction_pct.
## DamageCalculator applies BLOCK_CAP.
@export var block_reduction_pct: float = 0.0

@export_group("Consumable")
@export var consumable_effect: ConsumableEffect = ConsumableEffect.HEALTH
@export var effect_value: int = 0
## Consumables auto-stack by ID up to this cap (LOOT_AND_ECONOMY.md §9).
@export var stack_max: int = 20

@export_group("Economy")
## Base gold value; magic rarity multiplies at instance creation (§6).
@export var base_value: int = 0
## Field exists per §11 schema; v1 uses 1 everywhere (gating is future work).
@export var level_req: int = 1


func is_equippable() -> bool:
	return category == Category.WEAPON or category == Category.SPELL or category == Category.ARMOR


func is_stackable() -> bool:
	return category == Category.CONSUMABLE
