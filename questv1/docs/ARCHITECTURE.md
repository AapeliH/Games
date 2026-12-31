# Technical Architecture

## 1. Recommended technology
**Proposed:** Godot 4 + GDScript.

Reasons:
- Suitable for 2D games and reusable scenes/resources.
- Supports browser, Android, and Linux export paths.
- GDScript is approachable for an AI-assisted project.
- Data resources and scene composition support modular systems.

**Proposed renderer:** Compatibility renderer for broad hardware reach. Validate this against the actual browser and Raspberry Pi targets before locking it.

The architecture should avoid unnecessary platform-specific code. Use platform abstraction for input, save paths, and any browser-specific restrictions.

## 2. Core architecture principles
- Separate game rules from presentation.
- Separate combat logic from level geometry and environment scripts.
- Define items, attacks, enemies, quests, and region data as resources/data.
- Prefer composition and reusable scenes over large inheritance trees.
- Keep one authoritative owner for each major state (player stats, inventory, quests, world unlocks, saves).
- UI reads state and sends player intent; it should not own gameplay rules.
- Use signals/events for cross-system communication where appropriate.
- Avoid global singletons for every system. Use a small number of well-defined autoloads only where global lifetime is genuinely needed.

## 3. Suggested project layout
```text
res://
  project.godot
  scenes/
    boot/
    overworld/
    levels/
      level_templates/
      environments/
      boss_sections/
    actors/
      player/
      enemies/
    ui/
      hud/
      menus/
      inventory/
      character/
  scripts/
    core/
      game_state.gd
      scene_router.gd
      save_service.gd
      event_bus.gd
    world/
      overworld_controller.gd
      location_data.gd
      region_unlocks.gd
      encounter_launcher.gd
    player/
      player_controller.gd
      player_stats.gd
      progression_service.gd
      equipment_loadout.gd
      inventory_service.gd
    combat/
      combat_service.gd
      attack_executor.gd
      hitbox.gd
      hurtbox.gd
      damage_calculator.gd
      status_effect_service.gd
      block_controller.gd
    enemies/
      enemy_controller.gd
      enemy_brain.gd
      enemy_definition.gd
      enemy_spawn_config.gd
    items/
      item_definition.gd
      attack_definition.gd
      loot_generator.gd
      item_database.gd
    quests/
      quest_service.gd
      quest_definition.gd
      quest_state.gd
    ui/
      hud_controller.gd
      inventory_ui.gd
      menu_controller.gd
  data/
    items/
    attacks/
    enemies/
    loot_tables/
    quests/
    regions/
  assets/
    sprites/
    animations/
    audio/
    fonts/
  tests/
    unit/
    integration/
```

This is a starting point, not a requirement to create every file immediately. Keep the project smaller until a system is needed.

## 4. Major system responsibilities
### Game state and scene routing
- Track current high-level mode: overworld, adventure level, menus.
- Load/unload scenes and preserve relevant persistent state.
- Do not put combat rules in the scene router.

### World and level systems
- Overworld owns location selection, region unlocks, and encounter initiation.
- Adventure level scenes own geometry, platforms, hazards, exits, and local spawn points.
- Levels request enemy instances from data/configuration; they do not hard-code enemy combat behavior.

### Player
- Controller translates input into movement, jump, block, attack-slot activation, and quick-item use.
- Player stats/progression own health, mana, level, and stat changes.
- Equipment loadout owns the two attack slots and other gear slots.
- Inventory owns item quantities and item storage.

### Combat
- Combat service coordinates attack execution and damage resolution.
- Attack executor interprets an attack definition and activates the appropriate animation/hitbox/projectile/effect.
- Damage calculator applies damage, defense, modifiers, and relevant status effects.
- Combat must not depend on a specific level scene or environment.
- Enemies and bosses use the same combat contracts where practical.

### Items and attacks
- Item definitions describe identity, category, rarity, and equipment behavior.
- Attack definitions describe one executable attack/effect.
- A weapon or spell item references exactly one attack definition.
- Physical versus spell resource cost is data-driven, but current rule is physical = no mana cost, spell = mana cost.
- Do not implement arbitrary executable code inside data files; use a controlled set of attack/effect types.

### Quests and persistence
- Quest service tracks active/completed quest state and objective progress.
- Quest completion emits an event used by rewards, unlocks, and auto-save.
- Save service serializes persistent player, inventory, quest, and world state.
- Regular enemy respawns should not require saving every enemy state unless a specific quest or boss requires persistence.

## 5. Data model direction
Use Godot custom Resources or another strongly structured data format.

Conceptual `AttackDefinition` fields:
- stable ID
- display name
- attack category: physical or spell
- effect type: melee hitbox, projectile, area effect, etc.
- damage and damage type
- range/area parameters
- animation/VFX/SFX references
- cooldown
- mana cost (zero for physical attacks under current rules)
- hit reaction/knockback parameters
- optional status effects

Conceptual `ItemDefinition` fields:
- stable ID and display name
- item category: weapon, spell, armor, accessory, consumable, etc.
- rarity
- icon and visual references
- optional equipment slot
- optional `AttackDefinition` reference (one attack per weapon/spell)
- stat modifiers
- sell/drop metadata

Conceptual `EnemyDefinition` fields:
- stable ID, name, visuals
- base stats
- AI behavior profile
- attack definitions
- defense/resistance data
- rewards and loot-table reference

Conceptual `EnemySpawnConfig` fields:
- enemy definition reference
- level-specific stat scaling or overrides
- AI tuning
- loot override if needed
- spawn/respawn policy

## 6. Event examples
Use typed signals or a small event bus for events such as:
- `attack_started`
- `attack_hit`
- `actor_damaged`
- `actor_defeated`
- `loot_dropped`
- `quest_objective_updated`
- `quest_completed`
- `region_unlocked`
- `level_entered`
- `level_exited`

Avoid making all systems communicate through an untyped global event bus if direct references or typed signals are clearer.

## 7. Persistence
Persistent state should include, at minimum:
- player level and permanent stats
- current health/mana policy (whether restored on load is TBD)
- inventory and item quantities
- equipped gear and both attack slots
- completed/active quests
- unlocked regions/locations
- boss defeat flags
- gold

Save after quest completion (confirmed). Add a version field to save data and handle missing/new fields safely.

## 8. Platform considerations
- Browser first, then Android and Linux/Raspberry Pi.
- Avoid assumptions about file-system access, background execution, or browser storage.
- Test save/load in browser early.
- Test controller navigation and input mappings on each platform.
- Confirm target Pi model, resolution, and performance budget before optimizing.
- Avoid renderer features that are unavailable on the chosen low-end hardware.
