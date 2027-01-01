## Data-driven enemy spawn configuration (M3).
## Binds an EnemyDefinition to a scene and spawn placements. Reuse test
## (AI_BUILD_INSTRUCTIONS.md §8): one definition works in the Feel Lab AND
## a second scene via two spawn configs pointing at the same definition.
class_name EnemySpawnConfig
extends Resource

## Which scene this config belongs to (e.g. "feel_lab", "enemy_arena").
## Scenes look up their own configs; unknown scene_ids are ignored.
@export var scene_id: String = ""
@export var definition: EnemyDefinition = null
## Spawn placements in scene-local coordinates. Empty = single origin (0,0).
@export var positions: Array[Vector2] = []
## Initial facing per position index (1 right, -1 left); shorter arrays
## repeat. Empty = face left (-1), toward the usual player approach.
@export var facings: Array[int] = []
