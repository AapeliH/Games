## World interaction point (M7): vendor NPC, stash, door, etc. The player
## walks into the area, a prompt appears, and pressing interact (E / R2)
## emits `interacted`. The level decides what happens (open vendor panel,
## change scene, ...). Grey-box visual: a tinted box plus a prompt label.
class_name InteractStation
extends Area2D

signal interacted(station: InteractStation)
signal player_entered(station: InteractStation)
signal player_exited(station: InteractStation)

@export var station_name := "Interact"
## Optional hint appended to the prompt, e.g. "Buy and sell".
@export var prompt_hint := ""

var _player_in_range := false
var _prompt: Label


func _ready() -> void:
	body_entered.connect(_on_body_entered)
	body_exited.connect(_on_body_exited)
	_ensure_visual()
	_ensure_prompt()
	_refresh_prompt()


func _unhandled_input(event: InputEvent) -> void:
	if not _player_in_range:
		return
	if event.is_action_pressed("interact"):
		interacted.emit(self)
		get_viewport().set_input_as_handled()


func _ensure_visual() -> void:
	if get_node_or_null(^"Visual") != null:
		return
	var visual := ColorRect.new()
	visual.name = "Visual"
	visual.offset_left = -32.0
	visual.offset_top = -96.0
	visual.offset_right = 32.0
	visual.offset_bottom = 0.0
	visual.color = Color(0.55, 0.45, 0.75, 1.0)
	add_child(visual)


func _ensure_prompt() -> void:
	var existing := get_node_or_null(^"Prompt") as Label
	if existing != null:
		_prompt = existing
		return
	_prompt = Label.new()
	_prompt.name = "Prompt"
	_prompt.position = Vector2(-160.0, -150.0)
	_prompt.size = Vector2(320.0, 32.0)
	_prompt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt.add_theme_font_size_override("font_size", 18)
	_prompt.add_theme_color_override("font_color", Color(1, 1, 1, 0.9))
	add_child(_prompt)


func _refresh_prompt() -> void:
	if _prompt == null:
		return
	_prompt.visible = _player_in_range
	if _prompt_hint().is_empty():
		_prompt.text = "E: %s" % station_name
	else:
		_prompt.text = "E: %s (%s)" % [station_name, _prompt_hint()]


func _prompt_hint() -> String:
	return prompt_hint


func _on_body_entered(body: Node) -> void:
	if body == null or not body.is_in_group("player") or _player_in_range:
		return
	_player_in_range = true
	_refresh_prompt()
	player_entered.emit(self)


func _on_body_exited(body: Node) -> void:
	if body == null or not _player_in_range:
		return
	_player_in_range = false
	_refresh_prompt()
	player_exited.emit(self)