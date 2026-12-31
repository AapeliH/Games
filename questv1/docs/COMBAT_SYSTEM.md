# Combat System Specification

## 1. Goals
- Real-time combat occurs directly inside side-scrolling adventure levels.
- No separate combat arena scene or combat-mode transition.
- Combat code is reusable across levels, environments, enemy types, and bosses.
- Controls are accessible and do not require advanced fighting-game inputs.
- Weapons and spells are interchangeable sources for the two player attack slots.

## 2. Player combat controls
| Input | Action |
|---|---|
| X / Square | Attack 1 |
| Y / Triangle | Attack 2 |
| B / Circle | Block |
| A / Cross | Jump |
| Left stick / D-pad | Move |
| LB / L1 | Use selected quick item |
| LT / L2 | Previous quick item |
| RT / R2 | Next quick item |
| Start / Options | Pause/menu |
| Select / Share | Character/inventory (proposed mapping; not confirmed) |

No dodge/evade action is planned.

## 3. Two independent attack slots
- Attack 1 is assigned to X.
- Attack 2 is assigned to Y.
- Each slot contains one equipped weapon or spell item.
- Each weapon or spell supplies exactly one attack/effect.
- Both slots can be used freely without switching weapons.
- Each attack has its own cooldown.
- Equipping a different item changes the effect activated by that button.

Examples:
- Slot 1: sword slash; Slot 2: axe strike.
- Slot 1: sword slash; Slot 2: fireball.
- Slot 1: bow shot; Slot 2: ice spell.

The design should support two spells, two physical weapons, or a mixed loadout.

## 4. Mana and cooldown rules
**Confirmed:**
- Physical weapon attacks do not consume mana.
- Spell attacks consume mana on each successful cast/use.
- If mana is insufficient, the spell does not execute and clear player feedback is shown.
- Each attack has its own cooldown.

**Implementation guidance:**
1. Check whether the attack slot has a valid item and attack definition.
2. Check cooldown readiness.
3. If spell, check available mana.
4. If mana is insufficient, reject the cast and show feedback; do not start the attack cooldown unless a later design decision says otherwise.
5. If valid, deduct mana and start the cooldown at a clearly defined point in the attack lifecycle.
6. Execute the attack effect.
7. Resolve hits, damage, reactions, and effects.

Whether mana is refunded if a spell is interrupted is undecided. Keep the cast lifecycle structured so this can be changed.

## 5. Attack definitions
An attack definition should be data-driven and describe:
- ID/name
- physical or spell category
- effect type (melee, projectile, area, beam, etc.)
- damage, damage type, and modifiers
- range, hitbox, projectile speed, or area dimensions
- cooldown
- mana cost
- startup/active/recovery timing if relevant
- animation, VFX, and SFX
- knockback and hit reaction
- optional status effects

The initial implementation should support a small number of effect types, not an unrestricted scripting system.

## 6. Blocking
**Confirmed behavior:**
- Hold B / Circle to block.
- While blocking, incoming attack damage is reduced by a percentage modifier.
- The block percentage is determined by the level of the equipped defensive gear.
- Blocking reduces damage rather than automatically negating it.

Example: if the defensive gear provides 40% damage reduction and an incoming attack would deal 100 damage, the player takes 60 damage.

**Still to define:**
- The exact relationship between gear level and block percentage.
- Whether one dedicated shield/defensive item determines the value, or whether multiple equipped gear pieces contribute.
- Whether blocking restricts movement or attacks.
- Whether certain attacks can break through or bypass a block.

Keep the reduction calculation data-driven so the scaling formula can be tuned without changing the combat system.

## 7. Combat architecture boundaries
Combat system owns:
- attack activation and cooldowns
- hitbox/hurtbox interaction
- damage calculation
- knockback and hit reactions
- blocking resolution
- enemy attack execution
- combat feedback events

Level/environment owns:
- platforms, terrain, collision geometry
- hazards and environmental interactions
- spawn points and level progression
- boss-area layout

Enemy definition owns reusable stats, attacks, and AI profile. Level spawn configuration may tune difficulty or behavior for a particular placement.

## 8. Enemy and boss integration
- Reuse enemy definitions across multiple environments.
- Allow environment/level-specific spawn configuration.
- Regular enemies respawn when revisiting a level.
- Bosses generally remain defeated.
- Quest-specific enemies follow quest state.
- Bosses occupy special sections within the same level, not separate combat scenes.

Exact AI patterns, group encounter rules, boss phase rules, and scaling formulas remain open.

## 9. Combat test requirements
- X triggers only Attack 1; Y triggers only Attack 2.
- Both slots work without a weapon-switch action.
- Each slot has an independent cooldown.
- Physical attacks do not reduce mana.
- Spell attacks deduct the configured mana cost.
- Insufficient mana prevents spell execution and displays feedback.
- Cooldown and mana checks cannot be bypassed by rapid input.
- Combat works in more than one test level/environment without combat code changes.
- Enemy hit reactions and damage resolution are consistent across environments.
