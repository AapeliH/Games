## Damage resolution (STATS_AND_DAMAGE.md §4). Pure and static: no scene
## dependencies, RNG injected — fully unit-testable.
## Resolution order is deliberate: attack_power -> defense -> block -> crit -> floor.
class_name DamageCalculator
extends RefCounted

## Returns {damage: int, blocked: bool, crit: bool}.
static func calculate(
	attacker: PlayerStats,
	defender: PlayerStats,
	attack: AttackDefinition,
	balance: CombatBalance,
	rng: RandomNumberGenerator
) -> Dictionary:
	var raw: float = float(attack.base_damage) * (1.0 + attacker.get_attack_power_pct())
	var defense: float = maxf(0.0, defender.get_defense())
	var after_defense: float = raw * (balance.defense_k / (balance.defense_k + defense))

	var blocked: bool = attack.blockable and defender.is_blocking and defender.can_block
	var after_block: float = after_defense
	if blocked:
		var reduction: float = clampf(defender.get_block_reduction_pct(), 0.0, balance.block_cap)
		after_block = after_defense * (1.0 - reduction)

	# Crit applies AFTER block, then the MIN_DAMAGE floor is applied last.
	var crit: bool = rng.randf() < attacker.get_crit_chance()
	if crit:
		after_block *= attacker.get_crit_mult()

	var final_damage: int = maxi(balance.min_damage, int(round(after_block)))
	return {"damage": final_damage, "blocked": blocked, "crit": crit}
