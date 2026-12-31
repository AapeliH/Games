# Game Design

## 1. High concept
A single-player, 2D fantasy action RPG combining:
- A top-down overworld used primarily to navigate a world map and select locations.
- Side-scrolling adventure levels inspired by the exploration and action of *Zelda II*.
- Real-time combat integrated directly into those adventure levels.
- Character progression, equipment, loot, quests, secrets, and boss encounters.

The intended visual direction is 16-bit pixel-art fantasy with a classic SNES-era feel. The exact art direction is not finalized.

## 2. Platforms and presentation
- Initial target: browser.
- Later targets: Android and Linux, ideally including Raspberry Pi.
- Screen orientation: landscape, 16:9.
- Primary input: game controller.
- Single-player only.

The Raspberry Pi model and performance target remain undecided. Browser and native platform requirements must be tested early rather than assumed to be interchangeable.

## 3. World structure
### Overworld
- Top-down presentation.
- Primarily a navigational map with selectable locations, rather than a fully continuous world.
- Selecting a location launches its associated adventure level.
- Wandering monsters may trigger encounters from the overworld.
- Regions and locations are unlocked through quest and story progress.
- The world does not need to be fully interconnected; travel may use waypoints, boats, or other shortcuts. Exact travel rules are open.

### Adventure levels
- Side-scrolling levels with multiple paths, exploration, secrets, enemies, loot, and environmental challenges.
- Boss areas are special sections within the level, not separate combat scenes.
- Combat takes place in the level itself; there is no transition to a separate combat arena.
- Levels should support revisiting.

### Encounter and respawn rules
- Regular enemies respawn when a level is revisited.
- Bosses generally remain defeated.
- Quest-specific enemies follow quest state.
- Exact checkpoint and within-level respawn rules remain open.

## 4. Player character and progression
- One player character; no character classes.
- Character improves through experience/levels, stat increases, and a skill tree.
- Expected core stats include health, attack-related modifiers, and mana.
- Skill-tree branches and exact abilities are not finalized.
- Health and mana are the two currently planned primary resources. A stamina system is not planned unless later design needs justify it.

## 5. Combat and equipment
- Real-time combat is integrated into side-scrolling levels.
- The desired feel takes inspiration from classic fighting games, but inputs must remain accessible and must not require advanced fighting-game execution.
- No dodge/evade action. Holding B / Circle activates blocking and reduces incoming attack damage.
- Block effectiveness is a percentage-based damage reduction determined by the level of the player's equipped defensive gear. Blocking does not currently grant invulnerability.
- Exact gear-level-to-block-percentage scaling and whether multiple gear pieces contribute are open.
- Two independently equipped attack slots are used:
  - X activates Attack 1.
  - Y activates Attack 2.
- Each equipped weapon or spell provides one attack/effect.
- Both attacks are available without switching equipment.
- Each attack has its own cooldown.
- Physical weapons do not consume mana.
- Spells consume mana each time they are used.
- If the player lacks sufficient mana, the spell cannot be cast and the game should provide clear feedback.
- Damage, range, animation, cooldown, mana cost, and special effects are defined by the equipped attack item/effect.
- Exact combo mechanics, block behavior, enemy attack patterns, and weapon switching outside the two slots remain undecided.

## 6. Items, loot, and economy
A simplified loot and equipment system inspired by classic action RPGs:
- Item rarities.
- Some randomized item attributes.
- Equipment slots and bonuses.
- Weapon/spell drops, armor, consumables, and gold.
- Inventory and quick-use consumables.

Avoid recreating the complexity of a large loot-focused RPG. Keep item generation understandable and data-driven. Exact rarity tiers, equipment slots, affix rules, inventory limits, and economy values are open.

## 7. Quests and NPCs
- Main quest plus optional side quests.
- NPCs provide objectives, rewards, and unlocks.
- Completing quests can unlock new map locations or regions.
- Quest-specific enemy state must persist appropriately.
- Auto-save occurs after completed quests.
- Other save triggers and save-slot behavior remain undecided.

## 8. Enemies and bosses
- Enemies should be reusable across environments.
- Enemy definitions should separate core identity/stats/attacks from environment-specific configuration.
- The same enemy type may appear in a forest, castle, or dungeon with different configuration, difficulty, behavior, or loot.
- Bosses use larger or specially designed sections within the level.
- Enemy AI complexity and encounter composition are open design topics.

## 9. Design principles
1. Keep the game single-player and controller-first.
2. Keep combat integrated into exploration.
3. Make combat reusable and independent from level/environment implementation.
4. Prefer data-driven definitions over hard-coded item and enemy behavior.
5. Keep systems modular without overengineering.
6. Build in small, tested milestones.
7. Do not silently turn undecided recommendations into permanent design rules.
