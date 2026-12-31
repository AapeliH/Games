## Debug-only helper node (Feel Lab). Never add to shipped levels.
## F1 grant +100 XP   F2 kill all dummies   F3 respawn all dummies
## F5 save game       F9 reload save         F7/F8 honest "not built yet" stubs
class_name DebugTools
extends Node

const SAVE_KEY := "progression"


func _unhandled_input(event: InputEvent) -> void:
	var key := event as InputEventKey
	if key == null or not key.pressed or key.echo:
		return
	match key.keycode:
		KEY_F1:
			_grant_xp(100)
		KEY_F2:
			for dummy: Node in get_tree().get_nodes_in_group("dummy"):
				if dummy.has_method("kill"):
					dummy.kill()
		KEY_F3:
			for dummy: Node in get_tree().get_nodes_in_group("dummy"):
				if dummy.has_method("respawn"):
					dummy.respawn()
		KEY_F5:
			_save()
		KEY_F9:
			_load()
		KEY_F7:
			print("DebugTools: F7 (damage numbers) is not available until M7 (UI).")
		KEY_F8:
			print("DebugTools: F8 (item spawn) is not available until M4 (inventory).")


func _player() -> PlayerActor:
	return get_tree().get_first_node_in_group("player") as PlayerActor


func _progression() -> ProgressionService:
	var player := _player()
	return player.progression if player != null else null


func _grant_xp(amount: int) -> void:
	var progression := _progression()
	if progression == null:
		push_error("DebugTools: no player in scene.")
		return
	progression.add_xp(amount)
	print("DebugTools: granted %d XP (level %d)." % [amount, progression.level])


func _save() -> void:
	var progression := _progression()
	if progression == null:
		push_error("DebugTools: no player in scene.")
		return
	var state: Dictionary = SaveService.load_game()
	state[SAVE_KEY] = progression.build_state()
	SaveService.save_game(state)
	print("DebugTools: saved progression %s." % str(progression.build_state()))


func _load() -> void:
	var progression := _progression()
	if progression == null:
		push_error("DebugTools: no player in scene.")
		return
	if not SaveService.has_save():
		print("DebugTools: no save found.")
		return
	var state: Dictionary = SaveService.load_game()
	if state.has(SAVE_KEY):
		progression.apply_state(state[SAVE_KEY])
		print("DebugTools: reloaded progression (level %d)." % progression.level)
	else:
		print("DebugTools: save has no progression key.")