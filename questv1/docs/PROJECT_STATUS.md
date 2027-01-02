# Project Status

Last updated: 2027-01-02

## Current stage

**M7 — Level framework, persistence, vendor/stash UI: implemented, verified headlessly (2027-01-02), branch `M7`.** `LevelProgressState` (chests/secrets/persistent kills/flags) persisted per-level inside the save, `LevelBase` framework (enemy spawning from data, checkpoint respawn, hazards, persistent enemy defeat flags), chest/secret persistence, vendor + stash trade panels via `InteractStation` (new `interact` input action), and a showcase level exercising every system. GUT **96/96 passed (2883 asserts)**. Next per `AI_BUILD_INSTRUCTIONS.md` §8: **M8**. Previous stage below.

**M6 — Loot generation and economy: implemented, verified headlessly (2027-01-02), branch `M6`.** Loot roller (presence + weighted item + rarity + affix rolls, all `GameRng`-seeded), exact sell/buy arithmetic, vendor buy/sell atomicity, unlimited no-duplicate stash, auto-pickup with 60s expiry, enemy + chest drops, starting gold 25. Vendor/stash UI panels deferred (see M6 assumptions below). GUT **86/86 passed (2836 asserts)**. Next per `AI_BUILD_INSTRUCTIONS.md` §8: **M7**. Previous stage below.

**M5 — HUD and quick items: implemented, playtested, and merged (2027-01-02, PR #9).** Bottom-row HUD (health left, 4 quick slots centre, mana right), `UINavigator` controller-first focus layer, quick-slot assignment/cycling/use on `InventoryService`, damage/mana/empty-slot feedback, and 12 new unit tests. GUT **59/59 passed (330 asserts)**. User playtested gamepad + keyboard: two hotfix rounds followed (HUD layout, then joypad bindings + selection sync — see M5 hotfix log below). Next per `AI_BUILD_INSTRUCTIONS.md` §8: **M6 — Loot generation and economy**. Previous stage below.

**M4 — Inventory + Equipment: implemented, verified, committed (`60713ad`), and pushed to `origin/M4` (2027-01-01).** Item schema (definitions + instances with rarity/affixes), 20-slot stacking inventory, 3-slot equipment loadout (attack 1/2 + armor) wiring flat stat modifiers, a v1 item set of 12 items as data, starting loadout applied on fresh saves, and save round-trip for slots + equipment. Content validator now covers `data/items/` (definitions + loadout presets). GUT **47/47 passed (271 asserts)**, both test scenes smoke-run clean, web export rebuilt. User confirmed the M4 manual playtest. Next per `AI_BUILD_INSTRUCTIONS.md` §8: **M5 — HUD and quick items**. Previous stage below.

**M3 — Blocking + Enemies: implemented and verified headlessly (2027-01-01), branch `M3`.** Block is fully wired (hold to block, 40% move speed, ground only, cancels attacks) and one enemy (`wanderer_1`) is defined as data and reused in both the Feel Lab and a new Enemy Arena scene. GUT **32/32 passed (138 asserts)**. Awaiting user playtest + approval to commit. Previous stage below.

**M2 — Combat core, Stat Engine, Feel Lab: implemented, verified, and playtested in the browser (2026-12-31).** All automated checks pass: boot OK, core self-test PASSED, GUT 23/23 (102 asserts, including new end-to-end hit-registration tests), Feel Lab scene smoke-run clean, web export rebuilt. The user confirmed the web build playtest: "now it works perfectly" (movement, melee, fireball, dummy damage). Two combat bugs were found and fixed during the playtest: (1) `Hurtbox` had no `CollisionShape2D` so all hits silently whiffed - it now auto-creates a 20x40 body shape; (2) `Hitbox._process` was missing the STARTUP -> ACTIVE transition so melee never scanned - fixed, plus a freed-attacker guard. `boot.gd` gained a `DEV_ROUTE_TO_FEEL_LAB` dev route (boot hands off straight to the Feel Lab; flip to false when real menu routing lands). Added `tools/webserver.ps1` (static server for `export/web` on port 8765). Awaiting user approval to commit+push M2. Next up per `AI_BUILD_INSTRUCTIONS.md` §8: **M3 — Enemies** (not started).

The project has a concrete vertical slice definition:

- One walkable city hub.
- Three adventure levels:
  - `lvl_mill`
  - `lvl_vault`
  - `lvl_sewer`
- One disposable arena scene for overworld wandering monster encounters.
- Three NPCs:
  - `npc_odal`: main quest giver
  - `npc_briar`: side quest giver
  - `npc_mera`: vendor
- One wandering monster.
- Three quests:
  - `q_mill`
  - `q_vault_side`
  - `q_sewer`
- One episode-ending teleporter.

### M0 implementation log

Implemented and verified headlessly (Godot 4.8-stable, compatibility renderer):

- Godot project: `project.godot` (1280×720 viewport, stretch `viewport`/`keep`, nearest filtering, pixel snap, input map with controller-first bindings and desktop keyboard fallbacks for testing only).
- Folder structure per `ARCHITECTURE.md`, placeholder scripts for all subsystems.
- Boot scene (`scenes/boot/boot.tscn` + `scripts/core/boot.gd`): runs the content validator, checks autoloads, RNG determinism smoke check; exits nonzero on failure.
- Autoloads (3, kept minimal):
  - `GameRng` (`scripts/core/rng_service.gd`): seeded RNG with named per-system streams (`GameRng.stream("loot")`), SHA-256-derived per-stream seeds, `reseed()` support.
  - `SaveService` (`scripts/core/save_service.gd`): versioned JSON save (`user://savegame.json`, `SAVE_VERSION = 1`), round-trip tested, missing keys filled from defaults, migration hook in place.
  - `SceneRouter` (`scripts/core/scene_router.gd`): mode tracking via `GameState.GameMode` enum + `change_mode()`; no gameplay rules in router.
- Balance resources with scripts + `.tres` instances in `data/balance/`:
  - `combat_balance.tres` (DEFENSE_K=100, BLOCK_CAP=0.75, MIN_DAMAGE=1, POST_HIT_INVULN=0.25, block move mult 0.40, mana regen 2.0/s after 3.0s, level-up gains, LEVEL_CAP=10).
  - `economy_balance.tres` (Common ×1.0, Magic ×1.5, sell 25%, vendor markup 115%).
  - `rarity_config.tres` (drop table chances: enemy 25%/20% magic, chest 100%/40% magic; magic affixes 1–3).
  - `player_balance.tres` (base stats from STATS_AND_DAMAGE.md §2 + movement constants).
- Content validator (`scripts/core/content_validator.gd`): validates balance resources exist, load, have required fields, and pass cross-field sanity rules; reports file+field names; boot aborts on any error.
- Headless self-test: `tests/unit/core_selftest.gd` (save round-trip + defaults, RNG determinism + stream independence, content validation). Run: `godot --headless --path . --script tests/unit/core_selftest.gd`.

- Web export smoke test (PASSED 2026-12-30):
  - `export_presets.cfg` — "Web" preset, single-threaded (no threads → no COOP/COEP headers needed), no GDExtension, PWA off, exports to `export/web/` (gitignored).
  - Godot 4.8-stable export templates downloaded via CLI and installed to `%APPDATA%\Godot\export_templates\4.8.stable\`.
  - Export command: `godot --headless --path . --export-release "Web" export/web/index.html`.
  - Verified in-browser (localhost static server): engine loads on WebGL2/Compatibility, full boot log prints ("M0 boot OK"), no console errors.

Remaining before/with M1:

- GUT test framework setup (can land with M1).

### M1 implementation log (2026-12-31)

Implemented and verified headlessly (Godot 4.8-stable):

- Jump-feel constants added to `player_balance.tres` / `scripts/core/balance/player_balance.gd`:
  - `coyote_time = 0.10`, `jump_buffer_time = 0.10`, `jump_cut_multiplier = 0.45`.
  - Content validator extended: required-field checks plus rules (`jump_velocity` negative, `jump_cut_multiplier` in 0..1, coyote/buffer > 0, gravity > 0).
- `scripts/player/platformer_controller.gd` (`PlatformerController extends CharacterBody2D`): run, gravity, jump, coyote time, jump buffer, variable jump height (release-cut). Reads all feel constants from the balance resource. Exposes `reset_motion()`.
- `scenes/actors/player/player.tscn`: grey-box player (CharacterBody2D, 12×22 collision rect, group `player`).
- `scripts/world/follow_camera.gd` (`FollowCamera extends Camera2D`): follow deadzone, follow speed (0 = instant), optional rect bounds clamp.
- `scripts/world/checkpoint.gd` and `scripts/world/hazard.gd`: Area2D touch volumes emitting typed signals on player overlap.
- `scripts/world/sandbox_level.gd` + `scenes/levels/test_sandbox.tscn`: grey-box test level with ground segments, an 80px pit hazard, stepped platforms, one checkpoint (with `RespawnMarker`), camera with bounds. `quick_prev` input acts as a manual respawn for feel testing.
- GUT **9.7.1** installed at `addons/gut/` (clean install; enabled via `[editor_plugins]` in `project.godot`). Run tests **without `-d`** (debugger prompt wedges the run):
  `godot --headless --path . --script res://addons/gut/gut_cmdln.gd -gtest=res://tests/unit/test_content_validator.gd -gexit`
- `tests/unit/test_content_validator.gd`: 3 tests / 10 asserts — **3/3 passed** on GUT 9.7.1.
- Headless verification: boot OK, core self-test PASSED, no import warnings/errors.
- Web export rebuilt: `export_presets.cfg` now excludes `addons/gut/*` and `tests/*` from the bundle (pck ~74KB, down from ~1.5MB).

### M1 hotfix: sandbox spawn exports loaded null (2026-12-31)

Symptom: running `test_sandbox.tscn` failed with `Invalid access to property or key 'global_position' on a base object of type 'Nil'` at `sandbox_level.gd:23` (`_player.global_position = spawn_point.global_position`).

Root cause: in the Godot 4.8 `.tscn` text format, node-typed `@export` properties assigned as `NodePath("...")` only resolve to the referenced node if the `[node ...]` header lists them in a `node_paths=PackedStringArray("prop1", "prop2")` attribute (the engine flags such props via `FLAG_PATH_PROPERTY_IS_NODE` and resolves them deferred with `get_node_or_null` after instantiation — see `scene/resources/resource_format_text.cpp`, `_parse_node_tag`). The hand-written `test_sandbox.tscn` lacked that attribute, so `spawn_point` and `camera` loaded as `<null>` while `player_scene` (a resource reference, not a node path) was fine.

Fix:
- `scenes/levels/test_sandbox.tscn`: root `[node name="TestSandbox" ...]` header now includes `node_paths=PackedStringArray("spawn_point", "camera")` (matches what the editor saves).
- `scripts/world/sandbox_level.gd`: runtime fallback resolves `spawn_point`/`camera` via `get_node_or_null(^"SpawnPoint")` / `^"Camera2D"` if still null; fail-loud `push_error` names the field; `_respawn_player()` guards `_respawn_point == null`.

Verified: sandbox scene runs headlessly with no script errors; core self-test PASSED; GUT 3/3 (10 asserts); web export rebuilt (pck 74,172 bytes).

### M1 assumptions and notes

- Jump-feel constants (coyote 0.1, buffer 0.1, cut 0.45) are **proposed placeholders** pending the human sandbox review; expect tuning after feel feedback.
- Camera tunables (deadzone 40×28, follow speed 480, bounds) live as scene exports on `FollowCamera` — the balance resource has no camera entry; adding one is deferred to avoid scope creep.
- `scripts/player/player_controller.gd` remains a stub for the later orchestration milestone; `PlatformerController` is the movement component only.
- Hazard currently only triggers respawn; damage wiring comes with the combat milestone.
- Main scene remains `scenes/boot/boot.tscn`; the sandbox is run via F6 (run current scene) in the editor.

### M2 implementation log (2026-12-31)

Implemented and verified headlessly (Godot 4.8-stable):

- **Stat Engine** (`scripts/core/stat_engine.gd`): base + flat + percent modifier stack per stat, source-id keyed (`add_flat_modifier`/`add_percent_modifier`/`remove_source`), lazy recompute with cache, `stat_changed(stat, old, new)` emitted only on actual change.
- **PlayerStats** (`scripts/player/player_stats.gd`): health/mana pools, `STAT_*` constants, delegates all derived stats to an internal `StatEngine`; `apply_damage`/`spend_mana`/`can_afford_mana`/`restore_all`; mana regen after `regen_delay` from balance.
- **DamageCalculator** (`scripts/combat/damage_calculator.gd`): static, spec-exact order — `attack_power` → defense (`raw * defense_k/(defense_k+defense)`) → block → crit → `floor` with `MIN_DAMAGE` clamp; returns `{damage, blocked, crit}`; crit rolls after block; unblockable attacks skip block.
- **ProgressionService** (`scripts/player/progression_service.gd`): XP curve `100 * level`, level cap 10, level-up applies growth (`health_gain` etc.) and restores health/mana; `leveled_up` signal; `build_state()`/`apply_state()` for SaveService.
- **Attack system**: `attack_definition.gd` (Resource; melee `MELEE_HITBOX` / `PROJECTILE` kinds), `hitbox.gd` + `hurtbox.gd` (Area2D layers), `projectile.gd` (travel, lifetime, on-hit callback), `attack_executor.gd` (windup/active windows, hit-once per target), `attack_slots.gd` (two slots, cooldown + mana gating at activation, reject reasons `"empty slot"`/`"on cooldown"`/`"insufficient mana"`, mana rejection does NOT start cooldown), `combat_service.gd` (group-based cast routing + `cast_started`/`cast_rejected` signals).
- **PlayerActor** (`scripts/player/player_actor.gd`) composed onto `player.tscn`: movement + stats + slots + hurtbox + post-hit invulnerability (`POST_HIT_INVULN = 0.25`) + block (`block_controller.gd`, base 50%, capped at `BLOCK_CAP = 0.75`) + death/respawn.
- **Attack data** (`data/attacks/*.tres`, 5): `a_sword_slash`, `a_heavy_smash` (melee), `a_fireball`, `a_arcane_nova` (projectile/AoE), `a_mana_flood` (spell); physical attacks have 0 mana cost, spells > 0. Validated at boot by `content_validator.gd`.
- **Dummy target** (`scripts/combat/dummy_actor.gd` + `dummy.tscn`): group `dummy`, `defense_override` export, `take_hit(result, direction, attack)`, `kill()`/`respawn()`, health label.
- **Feel Lab** (`scenes/levels/combat_feel_lab.tscn` + `scripts/world/combat_feel_lab.gd`): player + 3 dummies (DEF 0/25/100), attack-definition cycling per slot (Q/E slot 1, Z/C slot 2 via raw keycodes since no Q/E/Z/C input actions exist), R resets dummies, HUD with HP/MP/level/XP + slot cooldowns + cast feedback + help; death auto-respawn.
- **DebugTools** (`scripts/core/debug_tools.gd`): F1 +100 XP, F2 kill dummies, F3 respawn dummies, F5 save / F9 load progression via `SaveService` (key `progression`).
- **Tests**: `tests/unit/test_combat.gd` (18 tests: stat engine, damage formula chain, block cap, crit-after-block, min-damage floor, mana gating, slot rules, level-up growth/restore, attack data validity) + existing `test_content_validator.gd` (3 tests). **GUT total: 21/21 passed, 98 asserts.**
- GUT notes: never pass `-d` (wedges); `autofree("Name")` returns untyped Node — use `X.new()` + `add_child_autofree()`; nodes resolved by name in `_ready` (e.g. AttackSlots' `PlayerStats` sibling) need `name` set before `add_child`; avoid parallel edits to one file (corrupted a file once, repaired).
- Headless verification: boot OK, `core_selftest.gd` PASSED, Feel Lab scene smoke-run (`--quit-after 120`) clean, web export rebuilt (single-threaded preset, addons/tests excluded).

M2 web playtest fixes (2026-12-31):

- **Bug: all attacks whiffed.** `hurtbox.gd` shipped without any `CollisionShape2D`, and an Area2D with no shape detects nothing - hitboxes/projectiles silently overlapped nothing. Fixed: `Hurtbox` auto-creates a body-sized shape (`body_size` export, default 20x40, centered at y = -size/2) in `_ready` if none exists.
- **Bug: melee never scanned.** `hitbox.gd::_process` match statement lacked a `Phase.STARTUP` arm, so `_enter_active()` was never called for attacks with `startup > 0` - only projectiles (which use `area_entered`) landed hits. Fixed: STARTUP now transitions to ACTIVE when the windup elapses.
- Added an `is_instance_valid(_attacker)` guard in `Hitbox._scan_for_hits` (attacker can be freed mid-swing during test teardown / scene changes).
- **Web build never reached the game**: `boot.gd` stopped after M0 validation. Added `DEV_ROUTE_TO_FEEL_LAB := true` const - boot now routes straight to the Feel Lab via `call_deferred` (scene swap inside `_ready` errors with "parent is busy adding/removing children"). Flip to false when real main-menu routing lands.
- **Web server**: `tools/webserver.ps1` (PowerShell HttpListener static server, port 8765, serves `export/web`). HEAD requests skip the body write (writing a body to HEAD returned 500). Required for wasm - `file://` won't work; Godot editor F5 is the alternative.
- **New regression tests** (`test_combat.gd`, now 20 tests in file): `test_melee_hitbox_actually_damages_dummy` and `test_fireball_actually_damages_dummy` - instantiate the real player + dummy scenes, execute the real attack, await physics frames, assert dummy health dropped. **GUT total: 23/23 passed, 102 asserts, 0 warnings.**
- User playtested the rebuilt web export: "now it works perfectly". M2 open items cleared except commit+push approval.
- One GUT warning remains ("3 unfreed children" in `test_combat.gd`) — cosmetic; nodes are freed with their host on autofree.

### M3 implementation log (2027-01-01, branch `M3`)

Implemented and verified headlessly (Godot 4.8-stable). All work is data-driven per `AI_BUILD_INSTRUCTIONS.md` ("content is data, never code").

- **Blocking** (`scripts/combat/block_controller.gd`): hold `block` to block; ground-only (`can_block = on_floor`); while blocking the actor runs at 40% speed (`CombatBalance.block_move_speed_multiplier`); attacks are cancelled — `AttackSlots.try_attack` now rejects with reason `"blocking"`. The rule logic is a **pure static function** `BlockController.resolve_block_state(wants_block, on_floor, input_enabled)` so it is unit-testable without input simulation. Wired into `player.tscn`. (The 50%/cap/unblockable/crit-after-block damage rules were already M2 and covered by existing tests.)
- **Enemy data resources**:
  - `scripts/enemies/enemy_definition.gd` (`EnemyDefinition extends Resource`): stats (max_health/defense/xp_reward), movement (move_speed, wander_speed_fraction), AI (aggro_radius, attack_range, telegraph_duration, attack_cooldown) and a required `attack: AttackDefinition`.
  - `scripts/enemies/enemy_spawn_config.gd` (`EnemySpawnConfig extends Resource`): scene_id + definition + spawn positions/facings.
  - `data/enemies/wanderer_1.tres`: the one v1 wandering monster (ART_AND_VISUALS.md §4) — 40 HP, DEF 5, 25 XP, aggro 140, attack range 28, telegraph 0.4 s, cooldown 1.0 s, sword_slash attack.
  - `data/enemies/spawn_feel_lab.tres` + `spawn_enemy_arena.tres`: **the same definition is reused in both scenes** (M3 acceptance criterion, locked by test).
- **Enemy runtime** (`scripts/enemies/enemy_controller.gd` + `enemy.tscn`, grey-box): builds its own `PlayerStats` + `Hurtbox` from the definition, takes hits through the same `take_hit(result, direction, attack)` contract as the dummy (real player sword damages it end-to-end), knockback + hitstun (input disabled, brain interrupted), death → `defeated` signal + XP grant via the player's `ProgressionService`, `respawn()` reset.
- **Enemy AI** (`scripts/enemies/enemy_brain.gd`): state machine IDLE (wander at 40% speed, rng-driven intervals) → CHASE (within aggro radius) → WINDUP (telegraph ramps with progress) → strike via `AttackExecutor.execute` → COOLDOWN → repeat. Getting hit during WINDUP/COOLDOWN cancels the telegraph and drops back to CHASE. **All randomness via `GameRng.stream("enemy_ai")`** — never global randi (fallback stream if the autoload is missing, e.g. plain unit-test hosts).
- **Integration**: Feel Lab spawns its enemies from `spawn_feel_lab.tres` (R respawns enemies too); new **Enemy Arena** (`scenes/levels/enemy_arena.tscn` + `scripts/world/enemy_arena.gd`) spawns 2 wanderers from `spawn_enemy_arena.tres`, tracks "enemies alive", R respawns all, player death respawn preserved.
- **Content validator**: now validates every `data/enemies/*.tres` (must be an EnemyDefinition or EnemySpawnConfig; unique non-empty ids; positive/within-range fields; non-null attack; unfilled spawn-position placeholder detection).
- **Tests**: new `tests/unit/test_enemy.gd` (9 tests): definition validity, spawn-config definition reuse, pure block rules, slot rejection while blocking, `enemy_ai` stream resolution, end-to-end sword-vs-enemy damage, windup telegraph + hit interruption, death → `defeated` + XP-from-definition, respawn restore. **GUT total: 32/32 passed, 138 asserts.**
- Headless verification: boot OK, Feel Lab + Enemy Arena smoke-runs (`--quit-after 120/180`) clean, zero script errors.
- Gotcha confirmed: after adding new `class_name` scripts, a headless editor scan (`godot --headless --path . --editor --quit`) is required once to refresh the global class cache, otherwise `--quit` runs fail with "Could not find type X in the current scope".

### M4 implementation log (2027-01-01, branch `M4`)

Implemented and verified headlessly (Godot 4.8-stable). Content is data, never code; RNG only via `GameRng` named streams.

- **Item schema**:
  - `scripts/items/item_definition.gd` (`ItemDefinition extends Resource`): `id`, `display_name`, `category` (WEAPON/SPELL/ARMOR/CONSUMABLE), optional `attack` reference, `defense`/`block_reduction_pct`, consumable effect + value, `stack_max`, `base_value`, `level_req`.
  - `scripts/items/item_instance.gd` (`ItemInstance extends RefCounted`): runtime item — uid (`GameRng.stream("items")` hex, counter fallback), `base_id`, rarity (common/magic), affix list `{id, value}`, value, level_req, stack count. `to_dict`/`from_dict` for save serialization.
  - `scripts/items/item_database.gd` (`ItemDatabase extends Node`): scans `res://data/items/` for `.tres` definitions keyed by id; created as a named child of `InventoryService`.
  - `scripts/items/affix_registry.gd`: 8 v1 affixes (max_health, max_mana, defense, attack_power_pct, block_reduction_pct, crit_chance, crit_mult, move_speed_pct) restricted per pool (WEAPON vs ARMOR); WEAPON and SPELL categories share the weapon pool. All affixes are flat stat deltas (percent-style affixes are fractions on zero-based stats).
- **Inventory** (`scripts/player/inventory_service.gd`): 20 slots, stack merging by `base_id` up to `stack_max`, `add_item`/`add_instance` (rejects with reason when full), `use_consumable` (heal/restore mana, decrement, clears slot at 0), `equip_from_slot` with rollback, `to_dict`/`from_dict` for saves. Signals: `inventory_changed`, `pickup_rejected`, `item_used`.
- **Equipment** (`scripts/player/equipment_loadout.gd`): 3 slots (ATTACK_1/ATTACK_2/ARMOR); equipping binds the item's `AttackDefinition` into `AttackSlots` or applies/removes affix + armor stat modifiers via `PlayerStats.add_flat_modifier` (sourced by slot name so re-equips never double-apply). Weapons need a free attack slot (rejected with "no free equipment slot" when both are full); armor slot always swaps and returns the worn piece. Signals: `equipment_changed`, `equip_rejected`.
- **Stats** (`scripts/player/player_stats.gd`): getters for max_health/max_mana/attack_power_pct/defense/block_reduction_pct/crit_chance/crit_mult/move_speed_pct plus `heal()` and `restore_mana()` (mana spend timer reset) used by consumables.
- **v1 item set (all data)**: `data/items/` — 5 weapons/spells (iron_sword, steel_axe, hunting_bow, firebolt, frost_nova), 3 armors (leather_armor, chain_mail, tower_plate), 4 potions (minor health/mana, health, mana); new attack `data/attacks/a_quick_shot.tres` for the hunting bow; `data/items/starting_loadout.tres` (`LoadoutPreset`: iron_sword + firebolt + leather_armor, 2 minor health + 1 minor mana potion) applied by `InventoryService` only when the inventory is fresh.
- **Content validator**: now validates every `data/items/*.tres` — unique non-empty ids, non-empty names, category-specific rules (weapons/spells must reference an existing attack; armor fields in range; consumables need positive effect + stack), and loadout presets (matching ids/counts arrays, all referenced item ids exist).
- **Tests**: new `tests/unit/test_inventory.gd` (15 tests): database loading, starting loadout apply + potion stock, armor equip/unequip stat wiring, category rejection, armor swap, weapon rejection when slots are full, magic affix modifier apply/remove, potion equip rejection, stack merging, full-inventory rejection, potion heal/decrement/clear, uid generation, and a full save round-trip of slots + equipment (JSON-stable). **GUT total: 47/47 passed, 271 asserts.**
- Headless verification: boot OK with item validation active, Feel Lab + Enemy Arena smoke-runs clean, web export rebuilt.

### M5 implementation log (2027-01-02, branch `M5`)

Implemented and verified headlessly (Godot 4.8-stable). The HUD reads state and sends intent only — all rules stay in `PlayerStats`/`InventoryService`.

- **Quick slots** (`scripts/player/inventory_service.gd`): `QUICK_SLOT_COUNT := 4`; `quick_slots: Array[String]` (base id or ""), `selected_quick`. `assign_quick` (validates bounds + stackability), `clear_quick`, `select_quick`, `cycle_quick(direction)`, `use_selected_quick()` (LB action; uses from matching stack, auto-assigns the first stackable as placeholder when the slot is empty). New signals `quick_selection_changed(index)`, `quick_use_failed(index, reason)` ("empty slot" / "none left"). `to_dict`/`from_dict` persist quick slots + selection (padded/clamped on load).
- **Mana feedback** (`scripts/player/player_stats.gd`): new `mana_rejected(amount)` signal emitted by `spend_mana` when the cast is unaffordable.
- **UINavigator** (`scripts/ui/ui_navigator.gd`): minimal controller-first focus navigator — `set_focus_count`, `select`, `cycle`, `confirm_selected`; signals `selection_changed`/`confirmed`; `_unhandled_input` maps `quick_next`/`quick_prev`/`quick_use` (LT/RT/LB). The single navigation entry point future UI surfaces build on.
- **HUD** (`scripts/ui/hud_controller.gd` + `scenes/ui/hud/hud.tscn`, instantiated as a child of `player.tscn`): code-built bottom row — health bar left (fill grows from the outer left edge inward), 4 quick slots centre (icon colour by effect: red health / blue mana, count label when >1, yellow selection border), mana bar right (fill anchored to the outer right edge, grows inward). Resolves `PlayerStats`/`InventoryService` from the `player` group at ready; owns a `UINavigator` child. Feedback: health frame pulses on damage, mana frame pulses on `mana_rejected`, used slot flashes white, failed LB flashes the slot red. Degrades gracefully with `push_warning` when the player/stats/inventory are missing.
- **Wiring**: HUD instantiated in `scenes/actors/player/player.tscn`; input actions `quick_use`/`quick_prev`/`quick_next` already existed (LB/LT/RT + U/I/O keys).
- **Tests**: new `tests/unit/test_quick_items.gd` (12 tests): default empty slots, assign validation, wrap-around cycling both directions, LB use consumes stack + heals, auto-assign placeholder, "empty slot" and "none left" failure signals, save round-trip of quick slots, UINavigator select/clamp/cycle/confirm, `mana_rejected` on overspend. **GUT total: 59/59 passed, 330 asserts.**
- Headless verification: class cache refreshed, boot OK, Feel Lab smoke-run clean, web export rebuilt.

#### Open-question decisions recorded (reversible placeholders)

- **Wrap-around cycling** (UI_UX.md §4): LT/RT wrap around both directions instead of stopping at the ends.
- **Quick-slot assignment** (UI_UX.md §4): no assignment UI yet; LB on an empty quick slot auto-assigns the first stackable consumable in the inventory (placeholder until the inventory panel lands in a later milestone). Assignment is plain data, so the future UI only needs to call `assign_quick`.

### M5 hotfix log (2027-01-02, user playtest)

Three rounds of fixes, all user-reported, all verified by user playtest (browser + editor, Xbox controller and keyboard):

- **`31e5fee` M5-hudfix1 — HUD bars rendered top-left.** `Control.resized` never fires when a full-rect CanvasLayer panel enters the tree already sized, so the code-built bottom row stayed at (0,0). Fixed with a deferred initial layout pass + viewport-size fallback in `hud_controller.gd`. Added `scripts/core/build_info.gd` (`BuildInfo.VERSION`, single source of truth) shown in the boot log, HUD top-right, and Feel Lab stats label so a screenshot proves which build is running.
- **`505c832` M5-hudfix2 — gamepad LB/LT/RT did nothing; View button triggered quick-use.** Root cause: the input map was authored with XInput-style indices, but Godot's `JoyButton` enum differs (BACK/View = 4, START = 6, LB = 9, RB = 10), and the triggers are **axes** (`JOY_AXIS_TRIGGER_LEFT` = 4, `JOY_AXIS_TRIGGER_RIGHT` = 5, `InputEventJoypadMotion`), not buttons. Fixed `quick_use` to button 9 (LB), `quick_prev`/`quick_next` to trigger axes 4/5, and `pause` from button 7 (left-stick click) to button 6 (Start) per UI_UX.md §2. Keyboard bindings untouched.
- **`7ed321d` M5-hudfix3 — cycling LT/RT/I/O never moved the yellow selection.** Two disconnected selection states existed: `UINavigator.selected` (input) vs `InventoryService.selected_quick` (which the HUD highlight reads). Fixed by routing `navigator.selection_changed` to `inventory.select_quick(index)` in `hud_controller.gd`, with an initial sync from the loaded save. `InventoryService` is now the single source of truth for quick selection.

### M6 implementation log (2027-01-02, branch `M6`)

Implemented and verified headlessly (Godot 4.8-stable). Per `LOOT_AND_ECONOMY.md`: drops are always valid, magic rolls correctly, affixes apply and remove cleanly (equipment layer, M4), transaction arithmetic is exact, stash transfers cannot duplicate, and everything round-trips through the existing save payload shape.

- **Affix balance data** (`scripts/core/balance/affix_balance.gd` + `data/balance/affix_balance.tres`): per-affix roll ranges (max_health 8-20, max_mana 5-15, defense 2-6, attack_power_pct 0.03-0.08, block_reduction_pct 0.02-0.06, crit_chance 0.01-0.04, crit_mult 0.05-0.12, move_speed_pct 0.02-0.05). Affix values roll to integers when the range minimum is >= 1.0; percent affixes stay fractional (data-driven rule, no per-affix flag).
- **Loot generation** (`scripts/loot/`):
  - `loot_table.gd` (`LootTable extends Resource`): id, `Source` (ENEMY/CHEST), weighted `entries` of `{item_id, weight}`. Items only — the design has no gold-drop source (§10).
  - `loot_roller.gd` (`LootRoller extends RefCounted`): fully injected (`ItemDatabase`, `RarityConfig`, `EconomyBalance`, `AffixBalance`, `RandomNumberGenerator`) — deterministic under a fixed seed, no global RNG. Roll order: presence chance (`item_chance_*`) -> weighted item pick -> magic chance (equippable only, so consumables are always common) -> 1-3 affixes from the category pool (count weighted by `affix_count_weights` 40/35/25, unique ids, capped attempts) -> value cached as `round(base_value * rarity multiplier)`.
  - `loot_spawner.gd` (static helper): builds rollers from the player's `GameRng` stream (duck-typed, plain-RNG fallback for headless tests), rolls a table and spawns the pickup.
  - Drop tables: `data/loot_tables/lt_wanderer_1.tres` (ENEMY: potions, iron_sword, leather_armor, hunting_bow, firebolt) and `lt_chest_common.tres` (CHEST: 5 equipment + 2 spells + 2 potions). `wanderer_1.tres` gained a `loot_table` export on `EnemyDefinition`.
- **Economy** (`scripts/items/`):
  - `economy_service.gd` (`EconomyService extends Node`, on `player.tscn`): `gold` with `earn`/`spend` (failed spend never takes partial gold; `transaction_failed(reason)` signal), `sell_price = round(value * sell_rate)`, `buy_price = round(base_value * vendor_markup)`, `to_dict`/`from_dict`.
  - `vendor_service.gd` + `vendor_stock.gd` + `data/vendor/vendor_stock.tres` (all 12 v1 items): buy checks stock -> definition -> gold -> capacity, then adds the item and spends — a failed buy never spends. Sell takes the instance out of a slot and pays the cached sell price.
  - `stash_service.gd`: unlimited stash, move-semantics only (`take_from_slot` first so a transfer can never duplicate; withdraw only into an empty slot), `to_dict`/`from_dict`.
  - `InventoryService.take_from_slot(slot)` added (removes and hands over the instance, never copies).
  - Save default: `meta.gold` starts at **25**.
- **World integration**:
  - `pickup.gd` + `pickup.tscn`: Area2D auto-collected on player contact (no button). Item pickups route through `add_instance` — a rejected pickup (full inventory) is NOT consumed and stays in the world. Gold pickups credit the player's `EconomyService`. Rarity-coloured name toast on success. 60s expiry (`EconomyBalance.pickup_expire_sec`).
  - `chest.gd` + `chest.tscn`: opens once, spawns table rolls in front of the player; darkened visual when opened. Persistence deferred to M7.
  - Enemy death now drops loot (`_drop_loot` after the XP grant); Enemy Arena spawns a common chest at a fixed position.
- **Content validator**: extended to `affix_balance.tres` (every registered affix has a sane range, no stale ranges), every `data/loot_tables/*.tres` (valid entries, real item ids, positive weights), and every `data/vendor/*.tres` (stock ids exist). Boot aborts on any error.
- **Tests**: new `tests/unit/test_loot.gd` (9 tests: drops only from table entries, presence chances, consumables always common, magic affixes valid/unique/in-range, integer affix rounding, cached value math, seed determinism + divergence, table item references) and `tests/unit/test_economy.gd` (18 tests: exact buy/sell prices incl. rounding cases, magic sell, earn/spend atomicity, vendor buy deduct + all four failure modes spend nothing, vendor sell, stash round-trip + no-duplicate deposit + occupied-slot rejection + serialization, economy serialization, pickup collect/reject-when-full/gold/expiry). **GUT total: 86/86 passed, 2836 asserts.**
- Headless verification: class cache refreshed, boot OK ("Questv1 M6-alpha"), Enemy Arena smoke-run clean, web export rebuilt.

#### M6 assumptions and notes (reversible)

- **Vendor/stash UI panels deferred.** The inventory panel is still "proposed, not confirmed" (UI_UX.md), so M6 delivers the full logic (services + data + validator) and defers the `npc_mera` vendor scene and stash panel to the UI milestone. All services are injectable and unit-tested, so the UI only wires them.
- **No gold drops in v1**: the design defines no gold drop source (§10); `Pickup.Kind.GOLD` exists for later sources (e.g. M7+), but enemy/chest tables roll items only.
- **Affix-count weights 40/35/25** come from the design doc (§3) via `RarityConfig.affix_count_weights`; index i rolls `magic_affix_min + i` affixes.
- **Affix value rounding rule** (integer when range min >= 1.0) is data-driven so the design's flat affixes and percent affixes coexist without flags.
- **Chest persistence deferred to M7** (chests reopen every visit for now); loot pickup persistence in saves likewise deferred.
- **LootSpawner RNG**: uses `GameRng.stream("loot")` when the player exposes the autoload contract, otherwise a plain seeded RNG so headless tests stay deterministic.
- **Starting gold 25** in `SaveService.DEFAULT_STATE` (design §4: enough for a minor potion round-trip demo).

### M7 implementation log (2027-01-02, branch `M7`)

Implemented and verified headlessly (Godot 4.8-stable). Per `WORLD_AND_PROGRESS.md`: levels are data-driven, per-level progress persists through `SaveService`, death restarts at the last checkpoint, and the vendor/stash UI (deferred from M6) is wired onto the M6 services.

- **Level progress state** (`scripts/core/level_progress_state.gd`, `LevelProgressState extends RefCounted`): per-level `level_id`, opened chests, found secrets, persistent enemy defeat ids, free-form flags, quest-kill counters, and a session-only `checkpoint_id` (never serialized). Tolerant `from_dict` (wrong/missing types fall back to empty containers) and `to_dict` round-trip.
- **Save integration** (`scripts/core/save_service.gd`): `DEFAULT_STATE` gains `levels: {}` and `stash: {items: []}`; `load_game()` merges missing top-level keys from defaults, so old M4-M6 saves upgrade in place. Level progress stores at `state["levels"][level_id]`; stash persists at `state["stash"]`.
- **World objects**:
  - `chest.gd`: `opened(chest)` signal, `is_open` guard (opens once, no re-drop), `mark_opened_without_drop()` for restoring persisted state. `LevelBase` marks chests opened in the save.
  - `secret_area.gd`: `discovered(secret_id)` signal + `mark_discovered()`; green tint when already found.
  - `enemy_definition.gd`: `persistent` flag + `persistent_id` (falls back to `id`); persistent enemies skipped on level load when already defeated in the save.
  - `level_exit.gd`, `checkpoint.gd`, `hazard.gd`: typed signals (`exit_reached`, `reached`, `triggered`) for levels to react to.
- **Level framework** (`scripts/world/level_base.gd`, `LevelBase extends Node2D`): exports `level_id`, player/enemy scenes, and `spawn_configs: Array[EnemySpawnConfig]`. Handles deferred player spawn, camera wiring, enemy spawning from data (skipping persistent-defeated ids, connecting `defeated` for persistence), checkpoint respawn (1.5s timer, session-only checkpoint), hazard damage (lethal), chest/secret persistence load+save via `SaveService`, and death -> checkpoint restart.
- **Vendor/stash UI** (the deferred M6 panels):
  - `interact_station.gd` (`InteractStation extends Area2D`): station visual + prompt label, emits `interacted` on the new **`interact` input action** (E / joypad button 7, added to `project.godot`). Owning level supplies the collision shape.
  - `trade_panel.gd` (`TradePanel extends CanvasLayer`): shared section/row keyboard+gamepad navigation (quick cycle, quick-use activate, pause closes), relayout on viewport resize, and toggling of the `ui_navigator` group so HUD focus is suspended while a panel is open.
  - `vendor_panel.gd`: buy section (stock) + sell section (bag) over `VendorService`; live gold readout; in-place refresh after each transaction.
  - `stash_panel.gd`: stash + bag transfer over `StashService`; persists to `state["stash"]` on close.
  - `ui_navigator.gd` / `hud_controller.gd`: join/toggle via the `ui_navigator` group; panels disable HUD navigation while open.
- **Showcase level** (`scenes/levels/showcase_level.tscn` + `scripts/world/showcase_level.gd`, `data/enemies/spawn_showcase.tres`): grey-box level exercising everything - vendor + stash stations, 2 chests, checkpoint, secret, hazard, exit zone, 2 reusable `wanderer_1` spawns; panels freeze player input while open and wire the player's `EconomyService`/`InventoryService` on ready.
- **Tests**: new `tests/unit/test_level_progress.gd` (10 tests: state round-trip, checkpoint exclusion, idempotent marks, malformed-dict tolerance, save defaults, level progress + stash save/load round-trips, chest opens once + persisted-open chest does not re-drop + fresh chest drops). **GUT total: 96/96 passed, 2883 asserts.**
- Headless verification: class cache refreshed, showcase scene smoke-run clean, web export rebuilt and boot-verified in the browser (clean console).

#### M7 assumptions and notes (reversible)

- **Checkpoint is session-only**: `checkpoint_id` is excluded from the save by design (death restart within a session; a fresh load respawns at the level spawn point).
- **Stations supply their own collision shape from the level** (`InteractStation` builds visual/prompt only) so the shape stays tunable per level without editing the station script.
- **Panels freeze the player via `PlayerActor.input_enabled`** rather than removing the body; velocity is zeroed on freeze to avoid mid-air drift.
- **`Chest.is_open` rename**: the boolean was renamed from `opened` because it clashed with the `opened(chest)` signal.
- Typed resource arrays serialize unreliably in hand-written `.tscn` files, so `ShowcaseLevel` preloads its spawn config/chest table as `@export` defaults instead.

---

## Document pack

Current design/development documents:

- `README.md`
- `GAME_DESIGN.md`
- `ARCHITECTURE.md`
- `COMBAT_SYSTEM.md`
- `UI_UX.md`
- `AI_BUILD_INSTRUCTIONS.md`
- `PROJECT_STATUS.md`
- `STATS_AND_DAMAGE.md`
- `LOOT_AND_ECONOMY.md`
- `WORLD_AND_PROGRESS.md`

`AI_BUILD_INSTRUCTIONS.md` has been cleaned up by the project owner and should be treated as the current implementation contract.

---

## Confirmed technical direction

### Engine and platform

- Engine: **Godot 4 + GDScript**.
- Renderer: **Compatibility renderer** recommended for broad browser/native reach.
- Initial target: **browser**.
- Later target: **Android**.
- Raspberry Pi: parked for future development.
- Future Raspberry Pi baseline, if revisited: **Raspberry Pi 5**.
- Landscape 16:9.
- Controller-first.
- Single-player only.

### Resolution and presentation

- Base resolution: **1280×720** (raised from 640×360 on 2027-01-01 at the user's request for higher-fidelity art: world/sprite scale ×4, screen-space UI ×2).
- Integer scaling.
- Nearest-neighbour filtering.
- Pixel snap enabled.
- 16-bit pixel-art fantasy / SNES-inspired direction.
- Final art direction and asset sources are not locked yet.

### Input

Confirmed controller actions:

| Input | Action |
|---|---|
| Left stick / D-pad | Move |
| A / Cross | Jump |
| X / Square | Attack 1 |
| Y / Triangle | Attack 2 |
| B / Circle | Block |
| LB / L1 | Use selected quick item |
| LT / L2 | Previous quick item |
| RT / R2 | Next quick item |
| Start / Options | Pause/menu |

No dodge/evade action.

No weapon-switch action.

Pause/menu is the preferred access point for inventory, character, map, quests, and options.

---

## Confirmed combat decisions

### Attack slots

- Two independently equipped attack slots:
  - X = Attack 1
  - Y = Attack 2
- Each slot contains one weapon or spell item.
- Each weapon/spell provides exactly one attack/effect.
- Both attacks are available without switching.
- Each attack has its own cooldown.
- Cooldown starts at attack activation/startup, not on hit.

### Mana

- Physical weapons do not consume mana.
- Spells consume mana on each cast.
- If mana is insufficient, the spell does not execute.
- Clear insufficient-mana feedback is required.
- No mana refund if a spell is interrupted in v1.

### Blocking

Confirmed:

- Hold B / Circle to block.
- Base block reduction: **50%**.
- Gear can modify the final `block_reduction_pct` stat.
- Block reduction cap: **0.75** (`BLOCK_CAP = 0.75`).
- Blocking does not grant full invulnerability.
- Blocking slows movement to **40%** move speed.
- Blocking cancels any in-progress attack.
- Blocking is ground-only.
- Player cannot attack while blocking.
- Releasing block immediately re-enables attacks.
- Some attacks may be marked `unblockable`.

Blocking reads the final `block_reduction_pct` stat from the Stat Engine. Combat code does not directly read “gear level.”

### Stats

Core v1 stats:

- Health / max health
- Mana / max mana
- Mana regeneration
- Attack power percent
- Defense
- Block reduction percent
- Crit chance
- Crit multiplier
- Move speed percent

No stamina in v1.

No resistances in v1.

The Stat Engine is the only system allowed to resolve and own stats.

### Damage order

Damage resolves in this order:

1. Attack base damage.
2. Attacker attack power.
3. Defender defense.
4. Block reduction, if blocking and blockable.
5. Crit.
6. Minimum damage / rounding.

---

## Confirmed loot and economy decisions

### Rarity

Only two rarity tiers in v1:

- Common
- Magic

Magic items have randomized stat affixes.

No sockets, runes, runewords, sets, uniques, identification, crafting, durability, repair, or respec in v1.

### Equipment slots

v1 equipment slots:

- Attack 1
- Attack 2
- Armor

Weapons and spells can occupy either attack slot.

Armor occupies the armor slot.

No shield, ring, accessory, or additional slot types in v1.

### Inventory

- 20 inventory slots.
- Slot-based.
- No grid rotation.
- Consumables auto-stack by item ID.
- Gold does not consume inventory slots.
- Full inventory rejects pickups.
- Items on the ground remain if inventory is full.
- Auto-pickup on contact.
- Ground pickups expire after 60 seconds, except quest items and boss drops.

### Vendor

Confirmed:

- Vendor is a third NPC in the city.
- Vendor is separate from the two quest givers.
- Vendor has fixed stock in v1.
- Vendor sells base items and consumables.
- Vendor buys items at 25% of item value.
- Vendor does not buy quest items.

### Stash

- One city stash chest.
- Unlimited capacity in v1.
- Same UI panel family as inventory.
- No gold storage in v1.

### Items

Starting loadout:

- Attack 1: `iron_sword`
- Attack 2: `firebolt`
- Armor: `leather_armor`
- Inventory:
  - 2× `minor_health_potion`
  - 1× `minor_mana_potion`
- Gold: 25

Base item list is defined in `LOOT_AND_ECONOMY.md`.

---

## Confirmed world and progression decisions

### World structure

v1 world:

- One walkable city.
- City has streets and buildings.
- Two adventure levels are entered through buildings.
- One adventure level is entered through a sewer grate.
- City is always available.
- Other locations are unlocked through quest state.

### Adventure levels

| ID | Name | Entered from | Role |
|---|---|---|---|
| `lvl_mill` | Old Mill | Building entrance | Main quest 1 |
| `lvl_vault` | Guild Vault | Second building | Side quest |
| `lvl_sewer` | City Sewers | Sewer grate | Main quest 2 / episode ending |

### Overworld encounter

Confirmed approach: option C.

- One wandering monster exists in v1.
- Contact with the monster warps the player into a small disposable arena scene.
- No separate combat mode.
- The arena uses the same combat system and player controller as adventure levels.
- After victory, the player returns to the city.
- On death, normal death rules apply with no item or gold loss.
- Monster respawns after 90 seconds.

### NPC roles

| NPC | Role |
|---|---|
| `npc_odal` | Main quest giver |
| `npc_briar` | Side quest giver |
| `npc_mera` | Vendor |

### Quests

v1 quests:

| Quest ID | Purpose |
|---|---|
| `q_mill` | Main quest in `lvl_mill` |
| `q_vault_side` | Side quest in `lvl_vault` |
| `q_sewer` | Final quest in `lvl_sewer` |

Quest flow:

1. `q_mill` is available from the start.
2. Completing `q_mill` unlocks `lvl_sewer`.
3. `q_vault_side` is available from the start.
4. Completing `q_vault_side` rewards XP, gold, and Chain Mail.
5. After `q_mill`, `q_sewer` becomes available.
6. Reaching the sewer teleporter completes `q_sewer`.
7. Episode completion sets `episode_complete = true` and autosaves.

### Progression

- XP and levels only in v1.
- Level cap: 10.
- No skill tree in v1.
- Future skill tree is possible but should be simple: health, mana, attack power, defense, or similar small stat choices.
- No classes.

### Death and respawn

- Death restarts the current level from the last activated checkpoint.
- No item loss.
- No gold loss.
- No XP loss.
- Regular enemies respawn when levels are revisited.
- Bosses/persistent enemies remain defeated.
- Quest enemies follow quest state.
- Checkpoint activation resets on level entry.
- Chests, secrets, and level flags persist.

### Level progress model

Persistent level progress includes:

- Level flags
- Opened chests
- Discovered secrets
- Defeated persistent enemies
- Quest-related state

Regular enemy kill state is **not** persisted, because regular enemies respawn.

---

## Confirmed save decisions

- Autosave after completed quests.
- Save data includes:
  - Player level and XP
  - Inventory
  - Equipment
  - Quick items
  - Gold
  - Quest states
  - Objective progress
  - Unlocked locations
  - Unlocked quests
  - Flags
  - Boss/persistent enemy defeat flags
  - Chest and secret state by level
  - Episode completion flag

Proposed additional save triggers:

- Manual save from pause menu.
- On leaving an adventure level.
- After vendor purchase or sale.
- After stash transfer.
- After location unlock.
- After episode completion.

Proposed default:

- Single save slot in v1.
- Health and mana restore to full on load.
- Save data includes `save_version`.
- Browser saves should use IndexedDB with localStorage fallback if needed.

---

## HUD / UI decisions

### Confirmed HUD layout

Bottom HUD row:

- Health bar on the left.
- Four quick-item slots in the center.
- Mana bar on the right.
- Health and mana bars are horizontal, not orbs.
- Health fills inward from the left screen edge.
- Mana fills inward from the right screen edge.

Quick items:

- Four quick-use slots.
- LB uses selected slot.
- LT cycles previous slot.
- RT cycles next slot.
- Items are assigned from inventory.
- Empty slots are inactive.
- Quantities are shown.

Deferred:

- Exact HUD depletion behavior may be revisited after testing.
- Exact visual feedback effects are not locked.

---

## Recommended but not locked

These are recommended for v1 but should still be validated during implementation:

- Godot 4.x exact minor version.
- Compatibility renderer behavior on the chosen browser targets.
- Exact pixel art style and asset source.
- Exact city layout.
- Exact adventure level layouts.
- Exact enemy stats, attack timings, and loot tables.
- Exact quest text.
- Exact final episode-complete sequence.
- Exact save trigger set beyond quest completion autosave.
- Exact audio style and licensed/generated asset list.

---

## Open decisions

The following are still open, but none should block M0 or M1:

### Gameplay/content

- Final city layout.
- Exact adventure level layouts.
- Exact enemy names/stats.
- Exact wandering monster behavior beyond patrol/contact/arena warp.
- Exact quest dialogue text.
- Exact episode-complete presentation.
- Whether the sewer contains a simple guardian/boss or only a traversal objective.
- Whether regular enemies should grant XP in every revisit or only first clear.

### UI/UX

- Final HUD depletion behavior after testing.
- Exact visual feedback style.
- Exact pause menu tab order.
- Whether Map is included in v1 pause menu or only available through world interaction.
- Controller prompts/glyph strategy.

### Technical

- Exact Godot 4 minor version.
- Browser export headers and hosting details.
- IndexedDB save strategy in Godot.
- Android input/touch fallback strategy.
- Linux export validation details.
- Future Raspberry Pi 5 performance target if revisited.

### Production

- Final art asset source.
- Final audio source.
- Licensing record for generated/converted assets.
- Final content volume beyond the vertical slice.
- Whether the vertical slice is enough to decide the project direction.

---

## Current assumptions

These assumptions are safe for the current vertical slice and should be recorded rather than treated as permanent design:

1. The city is the only hub and needs no fast travel.
2. The sewer is the final level and ends the episode with a teleporter.
3. The sewer does not need a boss in v1 unless later content wants one.
4. Quest item collection counts items present at turn-in and consumes them.
5. Chests and secrets persist after first discovery.
6. Regular enemies respawn on revisit.
7. The vendor buys items at 25% value.
8. Vendor sells base items at 115% value.
9. Stash is unlimited in v1.
10. Inventory capacity is 20 slots.
11. Ground loot expires after 60 seconds except quest items and boss drops.
12. Level-up fully restores health and mana.
13. Loading restores health and mana to full.
14. No skill tree is implemented in v1.
15. Raspberry Pi is not an active target yet.
16. Magic item affix-count weights (1/2/3 affixes → 50/35/15) are a proposed placeholder; the docs confirm 1–3 affixes but no weights.
17. Player movement constants (move speed 480 px/s, jump −1200, gravity 3600 — world scale ×4) are proposed placeholders until M1 feel-testing.
18. Keyboard fallbacks in the input map are desktop-testing conveniences only; controller bindings are authoritative.
19. `GameRng` default seed is fixed (0x5EED3210) until a seed selection feature is designed.

---

## Current next task

**M0–M5 are complete and merged.** M5 merged via PR #9 on 2027-01-02 after user playtest (gamepad + keyboard verified). Next: start **M6 — Loot generation and economy** from `AI_BUILD_INSTRUCTIONS.md` §8 on a fresh branch off `main`.

Reminder: every milestone must keep the web export building and must end runnable; keep GUT green (baseline 59/59, 330 asserts).

---

## Definition of current project readiness

The design pack is ready to begin implementation for M0–M6.

M7–M9 can also be implemented because `WORLD_AND_PROGRESS.md` now includes the needed quest, progression, save, and level-state rules.

M10 content/polish work still needs final art, audio, and level layout decisions.