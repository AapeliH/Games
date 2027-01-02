## Reusable modal list panel (M7 vendor/stash UI, UI_UX.md). Code-built like
## the HUD: a dim backdrop, a title, an info line, and one or more sections of
## selectable rows. Navigation reuses the existing controller scheme:
## quick_next/quick_prev move the highlight, quick_use confirms, pause closes.
## While open it suspends every UINavigator in the "ui_navigator" group so the
## HUD quick bar does not fight for the same buttons. Subclasses fill the
## content by overriding _populate() and handle confirmations in _activate().
class_name TradePanel
extends CanvasLayer

signal closed(panel: TradePanel)

const ROW_HEIGHT := 34.0
const PANEL_WIDTH := 760.0
const PANEL_MARGIN := 16.0
const COLOR_BACKDROP := Color(0.02, 0.02, 0.04, 0.72)
const COLOR_FRAME := Color(0.09, 0.09, 0.12, 0.96)
const COLOR_ROW := Color(0.16, 0.16, 0.21)
const COLOR_ROW_SELECTED := Color(0.32, 0.3, 0.14)
const COLOR_SECTION := Color(0.85, 0.8, 0.45)

## Section titles (one per section).
var sections: Array[String] = []
## Row labels per section, parallel to `sections`.
var section_rows: Array = []

var selected := 0
var _open := false

var _backdrop: ColorRect
var _frame: Panel
var _title_label: Label
var _info_label: Label
var _hint_label: Label
var _rows_host: Control
## Flattened row widgets: [{panel, label, section, row}] in display order.
var _row_nodes: Array = []


func _ready() -> void:
	layer = 20
	visible = false
	_build_ui()


func is_open() -> bool:
	return _open


## Subclasses push their data here (called by open_panel).
func _populate() -> void:
	pass


## Subclasses handle confirmation of the flattened row at `index`.
func _activate(_index: int) -> void:
	pass


## Subclasses can persist state when the panel closes.
func _on_closed() -> void:
	pass


func open_panel() -> void:
	if _open:
		return
	_populate()
	_rebuild_rows()
	_open = true
	visible = true
	_set_navigators_enabled(false)
	_update_highlight()


func close_panel() -> void:
	if not _open:
		return
	_open = false
	visible = false
	_set_navigators_enabled(true)
	_on_closed()
	closed.emit(self)


func set_info_text(text: String) -> void:
	if _info_label != null:
		_info_label.text = text


func _unhandled_input(event: InputEvent) -> void:
	if not _open:
		return
	var handled := false
	if event.is_action_pressed("quick_next"):
		selected = wrapi(selected + 1, 0, maxi(1, _row_nodes.size()))
		_update_highlight()
		handled = true
	elif event.is_action_pressed("quick_prev"):
		selected = wrapi(selected - 1, 0, maxi(1, _row_nodes.size()))
		_update_highlight()
		handled = true
	elif event.is_action_pressed("quick_use"):
		if not _row_nodes.is_empty():
			_activate(selected)
		handled = true
	elif event.is_action_pressed("pause"):
		close_panel()
		handled = true
	if handled:
		get_viewport().set_input_as_handled()


func _set_navigators_enabled(state: bool) -> void:
	for node: Node in get_tree().get_nodes_in_group("ui_navigator"):
		var navigator := node as UINavigator
		if navigator != null:
			navigator.enabled = state


func _build_ui() -> void:
	_backdrop = ColorRect.new()
	_backdrop.name = "Backdrop"
	_backdrop.color = COLOR_BACKDROP
	_backdrop.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_backdrop)

	_frame = Panel.new()
	_frame.name = "Frame"
	var style := StyleBoxFlat.new()
	style.bg_color = COLOR_FRAME
	style.border_color = Color(0.5, 0.5, 0.55)
	style.set_border_width_all(2)
	_frame.add_theme_stylebox_override("panel", style)
	_frame.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_frame)

	_title_label = Label.new()
	_title_label.name = "Title"
	_title_label.add_theme_font_size_override("font_size", 26)
	_title_label.add_theme_color_override("font_color", Color(0.95, 0.92, 0.75))
	_frame.add_child(_title_label)

	_info_label = Label.new()
	_info_label.name = "Info"
	_info_label.add_theme_font_size_override("font_size", 20)
	_info_label.add_theme_color_override("font_color", Color(0.95, 0.85, 0.4))
	_frame.add_child(_info_label)

	_rows_host = Control.new()
	_rows_host.name = "Rows"
	_rows_host.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_frame.add_child(_rows_host)

	_hint_label = Label.new()
	_hint_label.name = "Hint"
	_hint_label.text = "LT/RT select - U confirm - Esc close"
	_hint_label.add_theme_font_size_override("font_size", 16)
	_hint_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.55))
	_frame.add_child(_hint_label)

	get_viewport().size_changed.connect(_relayout)
	_relayout.call_deferred()


## Rebuild row widgets from `sections` / `section_rows`.
func _rebuild_rows() -> void:
	for child: Node in _rows_host.get_children():
		child.queue_free()
	_row_nodes.clear()
	selected = 0
	var y := 0.0
	for s: int in sections.size():
		var header := Label.new()
		header.text = sections[s]
		header.add_theme_font_size_override("font_size", 20)
		header.add_theme_color_override("font_color", COLOR_SECTION)
		header.position = Vector2(PANEL_MARGIN, y)
		header.size = Vector2(PANEL_WIDTH - PANEL_MARGIN * 2.0, ROW_HEIGHT)
		_rows_host.add_child(header)
		y += ROW_HEIGHT + 4.0
		var rows: Array = section_rows[s] if s < section_rows.size() else []
		for r: int in rows.size():
			var row_panel := Panel.new()
			var row_style := StyleBoxFlat.new()
			row_style.bg_color = COLOR_ROW
			row_panel.add_theme_stylebox_override("panel", row_style)
			row_panel.position = Vector2(PANEL_MARGIN, y)
			row_panel.size = Vector2(PANEL_WIDTH - PANEL_MARGIN * 2.0, ROW_HEIGHT - 4.0)
			_rows_host.add_child(row_panel)
			var row_label := Label.new()
			row_label.text = rows[r]
			row_label.position = Vector2(10.0, 0.0)
			row_label.size = row_panel.size
			row_label.add_theme_font_size_override("font_size", 18)
			row_panel.add_child(row_label)
			_row_nodes.append({"panel": row_panel, "label": row_label})
			y += ROW_HEIGHT
		y += 8.0
	_relayout()


func _update_highlight() -> void:
	for i: int in _row_nodes.size():
		var entry: Dictionary = _row_nodes[i]
		var row_panel: Panel = entry["panel"]
		var row_style := row_panel.get_theme_stylebox("panel") as StyleBoxFlat
		if row_style != null:
			row_style.bg_color = COLOR_ROW_SELECTED if i == selected else COLOR_ROW


func _relayout() -> void:
	if _backdrop == null:
		return
	var viewport_size := Vector2(1280.0, 720.0)
	if get_viewport() != null:
		viewport_size = get_viewport().get_visible_rect().size
	_backdrop.position = Vector2.ZERO
	_backdrop.size = viewport_size
	var frame_height := clampf(140.0 + ROW_HEIGHT * float(_row_nodes.size()), 200.0, viewport_size.y - 40.0)
	_frame.position = Vector2(
		(viewport_size.x - PANEL_WIDTH) * 0.5,
		(viewport_size.y - frame_height) * 0.5)
	_frame.size = Vector2(PANEL_WIDTH, frame_height)
	if _title_label != null:
		_title_label.position = Vector2(PANEL_MARGIN, 10.0)
		_title_label.size = Vector2(PANEL_WIDTH - PANEL_MARGIN * 2.0, 36.0)
	if _info_label != null:
		_info_label.position = Vector2(PANEL_MARGIN, 48.0)
		_info_label.size = Vector2(PANEL_WIDTH - PANEL_MARGIN * 2.0, 28.0)
	if _rows_host != null:
		_rows_host.position = Vector2(0.0, 84.0)
	if _hint_label != null:
		_hint_label.position = Vector2(PANEL_MARGIN, frame_height - 30.0)
		_hint_label.size = Vector2(PANEL_WIDTH - PANEL_MARGIN * 2.0, 24.0)