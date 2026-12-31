# Project Status

Last updated: 2026-12-31

## Current stage

**M1 — Side-scroll movement: COMPLETE (approved by human feel review, 2026-12-31).** All M1 acceptance criteria met: movement feels responsive, collisions correct, camera readable, sandbox reviewed and approved by the user. Placeholder feel constants in `player_balance.tres` kept as-is (user had no tuning requests). Next up per `AI_BUILD_INSTRUCTIONS.md` §8: **M2 — Combat core, Stat Engine, Feel Lab** (not started).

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

- Godot project: `project.godot` (640×360 viewport, stretch `viewport`/`keep`, nearest filtering, pixel snap, input map with controller-first bindings and desktop keyboard fallbacks for testing only).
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

- Base resolution: **640×360**.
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
17. Player movement constants (move speed 120 px/s, jump −300, gravity 900) are proposed placeholders until M1 feel-testing.
18. Keyboard fallbacks in the input map are desktop-testing conveniences only; controller bindings are authoritative.
19. `GameRng` default seed is fixed (0x5EED3210) until a seed selection feature is designed.

---

## Current next task

**M0 — Foundation is complete** (approved by user 2026-12-30). Next: start **M1** from `AI_BUILD_INSTRUCTIONS.md`.

M0 checklist (done):

- [x] Godot 4 project.
- [x] Folder structure.
- [x] 640×360 viewport setup.
- [x] Input Map.
- [x] Boot scene.
- [x] Scene router.
- [x] Save service stub.
- [x] Seeded RNG service.
- [x] Content validator.
- [x] Web export smoke test.
- [x] Updated `PROJECT_STATUS.md` after implementation.

Do not start combat, loot, quests, or world content until M1 groundwork (movement + placeholder player) is in.

---

## Definition of current project readiness

The design pack is ready to begin implementation for M0–M6.

M7–M9 can also be implemented because `WORLD_AND_PROGRESS.md` now includes the needed quest, progression, save, and level-state rules.

M10 content/polish work still needs final art, audio, and level layout decisions.