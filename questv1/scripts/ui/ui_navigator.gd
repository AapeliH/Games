## Minimal controller-first focus navigator (UI_UX.md §4). The single
## navigation entry point every UI surface builds on; M5 uses it for the
## quick-item bar (LT/RT cycle, LB confirm). Focus wraps around in both
## directions. Reads input only when a focus count is set.
class_name UINavigator
extends Node

signal selection_changed(index: int)
signal confirmed(index: int)

var focus_count := 0
var selected := 0
## When false, the navigator ignores all input (M7: trade panels suspend the
## HUD quick-item navigator while they are open).
var enabled := true


func set_focus_count(count: int) -> void:
	focus_count = maxi(0, count)
	selected = clampi(selected, 0, maxi(0, focus_count - 1))
	if focus_count > 0:
		selection_changed.emit(selected)


func select(index: int) -> bool:
	if focus_count <= 0 or index < 0 or index >= focus_count:
		return false
	if index == selected:
		return true
	selected = index
	selection_changed.emit(selected)
	return true


func cycle(direction: int) -> void:
	if focus_count <= 0:
		return
	selected = wrapi(selected + (1 if direction >= 0 else -1), 0, focus_count)
	selection_changed.emit(selected)


func confirm_selected() -> void:
	if focus_count <= 0:
		return
	confirmed.emit(selected)


func _unhandled_input(_event: InputEvent) -> void:
	if not enabled or focus_count <= 0:
		return
	if Input.is_action_just_pressed("quick_next"):
		cycle(1)
	elif Input.is_action_just_pressed("quick_prev"):
		cycle(-1)
	elif Input.is_action_just_pressed("quick_use"):
		confirm_selected()