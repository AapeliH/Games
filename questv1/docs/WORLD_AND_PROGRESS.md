### 2.3 Overworld encounters: the arena warp

**Confirmed: option C.** Overworld monsters do not fight in top-down view and there is no
separate combat *mode*. Contact with a wandering monster warps the player into a small,
disposable side-scrolling **arena scene**.

**v1 content:** exactly **one** wandering monster, patrolling a short path near the sewer
grate on the outskirts of the city.

Encounter flow:

1. City detects contact (or aggro radius) with the wandering monster.
2. `SceneRouter` loads `arena_generic.tscn` with an `EncounterDefinition` attached.
3. Player spawns at the arena entry marker.
4. On victory: exit gate opens, loot drops, player returns to the city at their last position.
5. On death: normal death rules apply, then return to the city. No item or gold loss.
6. The monster respawns in the city after `ENCOUNTER_RESPAWN_SEC = 90`.

Rules:
- Uses the same player controller and combat system as adventure levels. No second combat codebase.
- The arena is intentionally tiny: one room, one entry, one exit. It exists only to validate
  the encounter system.
- The wandering monster is a **system test**, not a quest step. It is repeatable and drops from
  its own loot table.

### 2.4 Location unlocks

`GameState` owns a set of unlocked location IDs. The city is always unlocked.

| Location | Unlocked by |
|---|---|
| `city` | always |
| `lvl_mill` | quest `q_mill` accepted |
| `lvl_vault` | quest `q_vault_side` accepted |
| `lvl_sewer` | quest `q_mill` completed |

`LocationDefinition` fields:
- `id`, `display_name`
- `scene_path`, `entry_marker`
- `interact_type`: `door`, `sewer_grate`, `teleporter`
- `unlock_required_quest`, `unlock_required_flag`
- `locked_feedback` text

Locked entrances show a locked state and give feedback on interaction. No entrance opens
without an explicit unlock rule.

### 2.5 The final teleport

**Proposed:** the teleporter sits at the end of `lvl_sewer`. The sewer level's final objective
is to reach and activate it. Completing the final quest activates it and triggers the
episode-complete sequence.

- No return trip is required in v1.
- On activation: set `episode_complete = true`, autosave, play transition, play epilogue screen.
- After the epilogue, return to title or reload the city.

### 2.6 Level content requirements

Each adventure level must contain at least:
- 3+ enemy spawn points, with at least one enemy type reused across levels
- 2 chests
- 1 checkpoint
- 1 secret area
- 1 hazard section
- 1 exit (or teleporter for `lvl_sewer`)

Each level must be completable and exitable without fighting everything.

---

# 3. Level progress state

`LevelProgressState` is the missing data model that makes the respawn rules implementable.

```json
{
  "level_id": "lvl_sewer",
  "checkpoint_id": "cp_2",
  "flags": { "grate_opened": true },
  "chests_opened": ["chest_1", "chest_3"],
  "secrets_found": ["secret_1"],
  "defeated_persistent_enemies": ["sewer_guardian"],
  "quest_kills": {"rat": 3}
}
```

Rules:
- Owned by `GameState`, persisted by `SaveService`.
- Levels read it on entry and apply it on exit.
- Written only by systems with a clear reason (combat, inventory, quest service).
- `LevelProgressState` records **permanent** progress only. It does not record regular enemy kills.

---

# 4. Respawn and persistence rules

| Thing | Persists? | Rule |
|---|---|---|
| Regular enemies | **no** | Respawn every level entry |
| Bosses / persistent enemies | **yes** | Stay defeated once flagged |
| Quest enemies | per quest | Governed by quest objective state |
| Chests | **yes** | Single-open, stay opened |
| Secrets | **yes** | Stay discovered |
| Level flags (doors, grates) | **yes** | Stay set |
| Checkpoint | **no** | Resets to level-entry checkpoint on each visit |
| Level ground loot | **no** | Expires after 60s, except quest items and boss drops |

Rationale: regular enemies respawning while chests stay open keeps levels replayable for
combat practice but preserves exploration rewards.

---

# 5. Death and checkpoints

- Checkpoints placed in levels; activate on touch.
- Death restarts the player at the last **activated** checkpoint, or the level entry if none.
- Health and mana restore to full on respawn.
- No loss of items, gold, or XP.
- Checkpoint activation persists for the session only; it does not save.
- Checkpoint activation state resets on level entry, per §4.

---

# 6. Quest framework

## 6.1 Quest state machine

```
locked → available → active → completed
```

- A quest becomes `available` when its prerequisites and availability flags are satisfied.
- A quest becomes `active` when accepted from a giver.
- A quest becomes `completed` when all objectives are met, or when turned in to the giver.

## 6.2 Quest definition

```json
{
  "id": "q_mill",
  "giver_npc_id": "npc_odal",
  "prerequisite_quests": [],
  "availability_flags": [],
  "objectives": [
    {"type": "tracker", "target_id": "rat", "count": 5},
    {"type": "collect_item", "base_id": "flour_sack", "count": 3}
  ],
  "rewards": {
    "xp": 60,
   