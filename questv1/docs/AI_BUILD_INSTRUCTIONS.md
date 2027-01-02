# Instructions for the AI Coding Agent

## 1. Role

You are the implementation engineer for this project. Build a maintainable, testable Godot 4
project in small milestones. The design documents are the source of truth.

Do **not** invent major game rules. When a missing decision blocks implementation, ask one
focused question with two or three concrete options. When a detail does not block progress,
use a reversible placeholder and record it in `PROJECT_STATUS.md`.

## 2. Source of truth

Read all of these before writing code. In case of conflict, higher documents win.

1. `AI_BUILD_INSTRUCTIONS.md` — how to work
2. `AI_BUILD_INSTRUCTIONS.md` §9 milestones — what to build, in what order
3. `STATS_AND_DAMAGE.md` — stats, damage order, block, attack lifecycle
4. `LOOT_AND_ECONOMY.md` — items, affixes, inventory, vendor, pickup
5. `WORLD_AND_PROGRESS.md` — city, levels, unlocks, quests, respawn, saves
6. `GAME_DESIGN.md` / `COMBAT_SYSTEM.md` / `UI_UX.md` / `ARCHITECTURE.md` — original design
7. `PROJECT_STATUS.md` — current state, assumptions, open decisions

Any decision recorded as confirmed in a document overrides a suggestion in another document.
Any value marked *proposed* is tunable and must live in a `.tres` balance resource, not in code.

## 3. Locked decisions — do not re-litigate

| Area | Decision |
|---|---|
| Engine | Godot 4 + GDScript, Compatibility renderer |
| Resolution | 1280×720 base, integer scaling, nearest-neighbour, pixel snap |
| Orientation | Landscape 16:9, controller-first |
| Platforms | Browser first. Android later. Raspberry Pi parked (Pi 5 baseline). |
| Player | One character, no classes, no stamina, no dodge |
| Attack slots | Two: X = Attack 1, Y = Attack 2. No weapon switching. |
| Block | Hold B/Circle. Base 50% reduction. `BLOCK_CAP = 0.75`. Slows to 40% move speed, ground only, cancels attack, unblockable attacks exist |
| Mana | Physical costs nothing. Spells cost mana. No refund on interruption. |
| Cooldown | Starts at attack activation (start of startup) |
| Loot | Common and Magic only. 1–3 affixes. No sockets, runes, sets, uniques, crafting, durability, repair |
| Equip slots | Attack 1, Attack 2, Armor |
| Inventory | 20 slots, slot-based, no rotation, auto-stack consumables. Gold takes no slot |
| Pickup | Auto-pickup on contact. Full inventory rejects pickup and leaves it on the ground |
| Pickup expiry | 60s, except quest items and boss drops |
| Economy | Gold only. Sell at 25%. Vendor is a third NPC. Vendor stock fixed in v1 |
| Progression | XP and levels, cap 10. **No skill tree in v1** |
| Combat location | Adventure levels and small arena scenes only. Never top-down on the city |
| Combat scene | No separate combat mode. Encounters warp to a disposable arena scene |
| Content slice | 1 city, 3 levels (`lvl_mill`, `lvl_vault`, `lvl_sewer`), 1 arena, 3 NPCs, 1 wandering monster, 3 quests |

## 4. Architecture invariants

These are structural rules. Do not violate them to save time.

1. **The Stat Engine is the only writer of stats.** No equipment, buff, UI, or combat code
   writes a stat directly. Everything reads resolved values and subscribes to change signals.
2. **Combat does not know about levels.** Combat code must not reference a specific scene,
   tilemap, or environment script. Reuse is validated in M7, not assumed.
3. **UI reads state, sends intent.** UI never owns gameplay rules.
4. **UI navigation is one system.** A single `UINavigator` handles d-pad/stick focus movement,
   confirm, back, and controller glyph display. Inventory, vendor, stash, pause menu tabs, and
   HUD are all built on it.
5. **One authoritative owner per state.** Player stats, inventory, quests, world unlocks, and
   level progress each have exactly one owner. No shadow copies.
6. **Seeded RNG, per-system streams.** `rng.stream("loot")`, `rng.stream("crit")`,
   `rng.stream("enemy_ai")`. Never call global `randi()` in gameplay code.
7. **Content is data, never code.** Items, attacks, enemies, loot tables, quests, locations,
   and spawns are resources. No executable code inside data.
8. **Validate content at boot.** Invalid data fails loudly with a file and field name.
   Never silently skip bad content.
9. **Tuning constants live in balance resources.** No magic numbers in gameplay scripts.
10. **Typed signals first.** Use a small typed event bus only where direct references are
    genuinely awkward. Do not build an untyped global pub/sub for everything.

## 5. Working rules

1. Read the relevant documents before each milestone and restate the plan in 5 lines or fewer.
2. Build the smallest complete vertical slice. No speculative systems.
3. Keep gameplay rules, data, UI, and scene composition in separate files.
4. Prefer composition and reusable scenes over deep inheritance.
5. Typed GDScript everywhere practical. Validate resource references.
6. No placeholder art with unclear licensing. Generated or CC0 art only, and record the source.
7. Do not add classes, multiplayer, stamina, dodge, crafting, or a skill tree. Not now, not later.
8. Update `PROJECT_STATUS.md` after every milestone: done, in progress, blocked, assumptions,
   open questions.
9. Never mark a feature complete until it has been run and tested.
10. Keep debug tools and test scenes outside production gameplay paths.
11. Do not silently expand scope. If a milestone grows, stop and ask.

## 6. Data and balance resources

Create these early and keep them small but real.

| Resource | Purpose |
|---|---|
| `combat_balance.tres` | `DEFENSE_K`, `BLOCK_CAP`, `MIN_DAMAGE`, `POST_HIT_INVULN`, block move multiplier, mana regen, level-up gains |
| `economy_balance.tres` | rarity multipliers, `SELL_RATE`, vendor markup |
| `rarity_config.tres` | tier weights, affix count weights, magic drop chance |
| `player_balance.tres` | base stats, movement constants |

Every number a designer would want to change must be in one of these. Any number that appears
twice in code is a bug.

## 7. Testing policy

Testing here means three separate things, and conflating them is a common failure.

**A. Automated tests (GUT, headless).** Logic only. Run in CI.

- Stat engine resolution and modifier stacking
- Damage formula order and clamping
- Block reduction and `BLOCK_CAP` enforcement
- Attack cooldown and mana gating
- Inventory capacity, stacking, and swap rejection
- Loot generation validity (never emits an invalid affix)
- Vendor buy/sell arithmetic
- Quest objective progress
- `LevelProgressState` and save round-trip
- Content validator (must fail on deliberately broken data)

**B. Manual checklists (human, in the Feel Lab).** Feel-dependent things.

- Jump responsiveness, coyote time, jump buffer, variable jump height
- Attack startup/recovery readability
- Enemy telegraphs are visible and readable
- Camera behaviour
- HUD readability at 1280×720

**C. Platform smoke tests.** Run at the end of each milestone that changes platform-relevant code.

- Web export loads and accepts a gamepad
- Save/load works in browser (IndexedDB, with localStorage fallback)
- Aspect ratio and safe areas on a phone
- Controller glyphs match the connected pad

**Feel is not unit-testable.** Never claim a feel feature is done without a human checking it.

## 7. Definition of done

A milestone is done when:

1. Its acceptance criteria pass on desktop.
2. The web export still builds and runs.
3. The content validator runs clean at boot.
4. Automated tests pass headless.
5. The manual feel checklist has been reviewed by a human.
6. `PROJECT_STATUS.md` is updated.
7. Handoff summary written per §10.

## 8. Milestones

Every milestone must keep the web export building. Every milestone must end runnable.

### M0 — Foundation

- Godot 4 project, folder structure from `ARCHITECTURE.md`
- Viewport 1280×720, `stretch_mode = viewport`, `stretch_aspect = keep`, nearest-neighbour, pixel snap
- Input Map with all actions from `UI_UX.md`, rebindable
- Boot scene, `SceneRouter`, mode tracking
- `SaveService` stub with version field and JSON round-trip
- Seeded `RNG` service with named streams
- Content validator script that runs at boot
- Web export smoke test that loads in a browser with a gamepad

**Acceptance:** project runs locally and in browser; gamepad moves a placeholder; save writes
and reads a versioned file; invalid content fails the boot validator.

### M1 — Side-scroll movement

- `platformer_controller.gd`: run, jump, gravity, collision
- Coyote time, jump buffer, variable jump height
- Camera with bounds and follow deadzone
- One grey-box test level with platforms, a pit, and a hazard
- Checkpoint touch volume

**Acceptance:** movement feels responsive; player collides correctly; camera readable;
jump feel reviewed by a human in a sandbox scene.

### M2 — Combat core, Stat Engine, Feel Lab

- `StatEngine` with modifier sources and cached resolution
- `damage_calculator.gd` implementing the order in `STATS_AND_DAMAGE.md` §4
- `combat_balance.tres`
- `AttackDefinition` resource and controlled effect types (melee hitbox, projectile, area)
- Two attack slots: X and Y, independent cooldowns
- Physical vs spell categories; mana deduction at activation
- Insufficient-mana rejection with feedback
- `POST_HIT_INVULN` and hit reactions
- **Combat Feel Lab**: sandbox scene with all attacks, dummy targets, and a debug HUD
- **Debug tools**: grant XP, spawn item, kill all, warp, reload save

**Acceptance:** X triggers only Attack 1, Y only Attack 2; physical costs no mana; spell
deducts mana; insufficient mana blocks cast with feedback; cooldowns independent and not
bypassable by spamming; Feel Lab allows tuning attack numbers without touching code.

### M3 — Blocking and enemies

- `block_controller.gd`: hold B/Circle, 40% move speed, ground only, cancels attacks
- Block reads `block_reduction_pct` from the Stat Engine, never from gear directly
- `unblockable` flag honoured
- `EnemyDefinition` and `EnemySpawnConfig` resources
- One enemy with telegraph, chase, attack, and damage response
- Enemy uses the same combat contracts as the player

**Acceptance:** holding block reduces a 100-damage hit to 50; gear can change the value;
`BLOCK_CAP` enforced; `unblockable` ignores block; not blocking applies full damage; blocking
never grants invulnerability; one enemy definition reused in the Feel Lab and a second scene.

### M4 — Inventory and equipment

- Inventory service, 20 slots, slot-based, auto-stack consumables
- Equipment slots: Attack 1, Attack 2, Armor
- Equip/unequip changes attack bindings and recomputes stats
- Item instance schema from `LOOT_AND_ECONOMY.md` §11
- Item definitions for the v1 base item list
- Inventory capacity rejection and feedback
- Swap rejection when full

**Acceptance:** equipping a weapon changes the X or Y attack; equipping armor changes defense
and block; stats update within one frame; full inventory rejects pickup; equip changes are
reflected in the Stat Engine and emitted as a signal.

### M5 — HUD and quick items

- Bottom row: health left, four quick slots centre, mana right
- Health fills inward from the left edge, mana from the right edge
- Quick slots show icons and quantities; empty slots inactive
- LB uses selected slot, LT/RT cycle
- Quick-item assignment from inventory
- Damage, mana, insufficient-mana, and item-use feedback
- Built on `UINavigator` so it works with a controller

**Acceptance:** HUD readable at 1280×720; bars and slots do not obscure gameplay; quick-slot
state matches inventory state; controller-only navigation works.

### M6 — Loot generation and economy

- Loot roller: presence roll → rarity roll → affix count → affix values
- Affix registry and pool filtering by item category
- Item value and sell price calculation
- Auto-pickup on contact, with capacity check
- Pickup expiry after 60s
- Vendor NPC: fixed stock, buy at markup, sell at 25%
- Stash chest: unlimited, same panel as inventory
- Drop tables for v1 enemies and chests

**Acceptance:** drops are always valid; magic items roll correctly; affixes apply and remove
cleanly; selling and buying arithmetic is exact; stash transfer creates no duplicates;
save/load preserves all of it exactly.

### M7 — Level framework and level progress

- Reusable side-scrolling level structure
- Spawn points driven by `EnemySpawnConfig`
- Checkpoints, hazards, secrets, chests, exits
- `LevelProgressState` with flags, opened chests, secrets, persistent enemies
- Respawn rules from `WORLD_AND_PROGRESS.md` §4
- Death and checkpoint restart, no loss
- Boss/persistent-enemy defeat flags
- **Reuse test:** the same enemy definition works in two different levels without changing
  combat or enemy scripts

**Acceptance:** regular enemies respawn on revisit; chests stay open; secrets stay found;
death restarts at checkpoint with no loss; the reuse test passes.

### M8 — City and arena encounters

- Walkable city with streets, plaza, three NPC positions
- Three entrances: two building doors, one sewer grate
- Entrance lock/unlock states and feedback
- Locked entrance feedback
- Wandering monster patrolling a path
- Contact triggers arena warp with `EncounterDefinition`
- Arena scene: one room, entry, exit gate, loot, return to city
- Encounter respawn after 90s
- Return position preserved

**Acceptance:** walking between city, buildings, sewer, and arena works without scene state
loss; locked entrances reject entry; contact with the monster warps to the arena; victory
returns to the city at the previous position; defeat applies death rules with no loss.

### M9 — Quests and progression

- Quest service, state machine, objective types
- Objective tracking via typed events
- Quest definitions for `q_mill`, `q_vault_side`, `q_sewer`
- NPC dialogue and turn-in
- Rewards: XP, gold, items, location unlocks, quest unlocks, flags
- Location unlock model from `WORLD_AND_PROGRESS.md` §2.4
- XP, levels, level-up gains, level cap 10
- Level-up restores health and mana
- Auto-save on quest completion
- Proposed extra save triggers: level exit, vendor/stash transaction, location unlock,
  manual save from pause menu
- Teleporter activation on final quest completion
- Episode-complete sequence and flag

**Acceptance:** each quest progresses correctly; rewards grant as specified; completion unlocks
the correct location; auto-save fires; teleporter activates only after the final quest;
level-up applies gains and restores resources.

### M10 — Content, polish, platform validation

- Finalise the three levels, arena, and city to the content requirements in §2.6
- Audio placeholders or licensed assets
- Screen shake, hit flash, hitstop, SFX
- Pause menu with tabs: Inventory, Character, Map, Quests, Options
- Controller glyph display
- Settings: rebind, audio, screen shake toggle
- Accessibility: colourblind-safe rarity colours, text scaling, shake toggle
- Performance pass against a stated budget
- Android export smoke test
- Linux export smoke test

**Acceptance:** the full slice is playable end to end from a fresh save; browser, Android, and
Linux builds all run; performance is stable; accessibility options work; the episode-complete
sequence triggers correctly.

## 9. Handoff format

Report at the end of every session:

```
Milestone: M2 — Combat core
Status: complete, pending web export test

Files created:
  scripts/core/stat_engine.gd
  scripts/combat/damage_calculator.gd
  data/balance/combat_balance.tres
  scenes/debug/combat_feel_lab.tscn

Files modified:
  project.godot
  scripts/player/player_controller.gd

What works:
  - X and Y trigger independent attacks
  - Physical attacks cost no mana; firebolt costs 8
  - Insufficient mana rejects the cast and shows feedback
  - Damage resolves in the documented order

Tests:
  - Automated: 14 tests added, all pass headless
  - Manual: jump feel not yet reviewed

Known issues:
  - Projectile lifetime not clamped; long-lived projectiles can accumulate
  - Feel Lab debug HUD overlaps the play area at 640×360 (historical: base resolution has since been raised to 1280×720)

Assumptions made:
  - Cooldown starts at activation, per STATS_AND_DAMAGE.md §6

Decisions needed:
  - None

Next task:
  - Clamp projectile lifetime, then start M3 blocking
```

## 10. When to stop and ask

Stop and ask if a milestone requires:

- A new system not described in any document
- A change to a locked decision in §3
- A new platform target or renderer change
- Content volume beyond the slice in §3
- More than one new milestone's worth of work
- Any change to the Stat Engine's ownership model
- Any change to input bindings

Do not ask about values that are marked tunable. Tune them and record the change.

## 11. Task prompt template

Use this shape for every implementation request:

```
Milestone: M3
Task: implement hold-to-block
Read first: STATS_AND_DAMAGE.md §5, COMBAT_SYSTEM.md §6, AI_BUILD_INSTRUCTIONS.md §3 and §8
Constraint: block reads block_reduction_pct from the Stat Engine, never from gear
Constraint: BLOCK_CAP = 0.75 from combat_balance.tres
Constraint: no new input bindings, no new systems
Deliver: block_controller.gd, tests, PROJECT_STATUS.md update, handoff summary
Do not: add a shield item, add a block-break, add a parry, change move speed formula location
```

Every task prompt must name the milestone, the documents to read, the constraints, the
deliverables, and the explicit "do not" list.