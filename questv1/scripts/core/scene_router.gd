## Autoload singleton: SceneRouter.
## Single system responsible for all scene changes and high-level mode tracking
## (ARCHITECTURE.md: "SceneRouter handles mode changes"). Contains no gameplay rules.
extends Node

## Emitted after a mode change completes (new scene is current).
signal mode_changed(previous: GameState.GameMode, current: GameState.GameMode)

var current_mode: GameState.GameMode = GameState.GameMode.BOOT


## Transition to a new mode by loading `scene_path` and swapping it in.
## `payload` carries hand-off data for the incoming scene (e.g. region id).
func change_mode(new_mode: GameState.GameMode, scene_path: String, payload: Dictionary = {}) -> Error:
	var packed: PackedScene = load(scene_path)
	if packed == null:
		push_error("[SceneRouter] Failed to load scene '%s' for mode %s" % [scene_path, GameState.GameMode.keys()[new_mode]])
		return ERR_CANT_OPEN

	var previous := current_mode
	var err := get_tree().change_scene_to_packed(packed)
	if err != OK:
		push_error("[SceneRouter] change_scene_to_packed failed for '%s': %d" % [scene_path, err])
		return err

	current_mode = new_mode
	# Notify after the frame the new scene is active so listeners see final state.
	mode_changed.emit(previous, new_mode)
	if not payload.is_empty():
		print("[SceneRouter] payload for %s: %s" % [GameState.GameMode.keys()[new_mode], payload])
	return OK
