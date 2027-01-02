## M5 HUD (UI_UX.md §3): one bottom row — health bar left, four quick-item
## slots centre, mana bar right. Health fill grows from the outer left edge
## inward; mana fill grows from the outer right edge inward. Reads player
## state and sends intent through InventoryService/UINavigator; owns no rules.
class_name HudController
extends CanvasLayer

const BAR_WIDTH := 380.0
const BAR_HEIGHT := 28.0
const ROW_MARGIN := 12.0
const EDGE_MARGIN := 24.0
const SLOT_SIZE := 48.0
const SLOT_GAP := 8.0

const COLOR_HEALTH := Color(0.78, 0.18, 0.18)
const COLOR_MANA := Color(0.22, 0.42, 0.85)
const COLOR_FRAME := Color(0.08, 0.08, 0.1, 0.85)
const COLOR_SELECTED := Color(0.95, 0.9, 0.4)
const COLOR_EMPTY := Color(0.3, 0.3, 0.34, 0.6)
const COLOR_HEALTH_ITEM := Color(0.9, 0.35, 0.35)
const COLOR_MANA_ITEM := Color(0.4, 0.6, 0.95)

var player: PlayerActor
var stats: PlayerStats
var inventory: InventoryService
var navigator: UINavigator

var _layout_panel: Control
var _health_frame: Panel
var _health_fill: ColorRect
var _mana_frame: Panel
var _mana_fill: ColorRect
var _version_label: Label
var _slot_nodes: Array = [] # [{panel, icon, count, highlight}]


func _ready() -> void:
	layer = 10
	_build_ui()
	player = get_tree().get_first_node_in_group("player") as PlayerActor
	if player == null:
		push_warning("HudController: no player in 'player' group; HUD idle.")
		return
	stats = player.get_node_or_null(^"PlayerStats") as PlayerStats
	inventory = player.get_node_or_null(^"InventoryService") as InventoryService
	if stats == null or inventory == null:
		push_warning("HudController: player missing PlayerStats/InventoryService.")
		return
	navigator = UINavigator.new()
	navigator.name = "UINavigator"
	# M7: trade panels (vendor/stash) suspend HUD navigation via this group.
	navigator.add_to_group("ui_navigator")
	add_child(navigator)
	navigator.set_focus_count(InventoryService.QUICK_SLOT_COUNT)
	navigator.confirmed.connect(_on_confirm)
	# Route the navigator's focus onto InventoryService, the single source of
	# truth the HUD highlight reads (quick_selection_changed -> _refresh_slots).
	# Without this, LT/RT only moved the navigator's internal index and the
	# yellow highlight never followed.
	navigator.selection_changed.connect(func(index: int) -> void: inventory.select_quick(index))
	# A loaded save may select a different quick slot; adopt it up front.
	navigator.select(inventory.selected_quick)
	stats.health_changed.connect(_on_health_changed)
	stats.mana_changed.connect(_on_mana_changed)
	stats.damaged.connect(_on_damaged)
	stats.mana_rejected.connect(_on_mana_rejected)
	inventory.inventory_changed.connect(_refresh_slots)
	inventory.quick_selection_changed.connect(func(_index: int) -> void: _refresh_slots())
	inventory.item_used.connect(_on_item_used)
	inventory.quick_use_failed.connect(_on_quick_use_failed)
	_refresh_health(stats.health, stats.max_health())
	_refresh_mana(stats.mana, stats.max_mana())
	_refresh_slots()
	# The layout panel can enter the tree already sized, in which case its
	# `resized` signal never fires and the bottom row would stay at (0,0).
	# Force one layout pass after the current frame settles.
	_layout.call_deferred()


func _build_ui() -> void:
	_layout_panel = Control.new()
	_layout_panel.name = "Layout"
	_layout_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	_layout_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_layout_panel.resized.connect(_layout)
	add_child(_layout_panel)

	_health_frame = _make_frame()
	_health_frame.name = "HealthBar"
	_layout_panel.add_child(_health_frame)
	_health_fill = ColorRect.new()
	_health_fill.color = COLOR_HEALTH
	_health_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_health_frame.add_child(_health_fill)

	_mana_frame = _make_frame()
	_mana_frame.name = "ManaBar"
	_layout_panel.add_child(_mana_frame)
	_mana_fill = ColorRect.new()
	_mana_fill.color = COLOR_MANA
	_mana_fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_mana_frame.add_child(_mana_fill)

	_slot_nodes.clear()
	for i: int in InventoryService.QUICK_SLOT_COUNT:
		var panel := _make_frame()
		panel.name = "QuickSlot%d" % i
		_layout_panel.add_child(panel)
		var icon := ColorRect.new()
		icon.color = COLOR_EMPTY
		icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
		panel.add_child(icon)
		var count := Label.new()
		count.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		count.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
		count.mouse_filter = Control.MOUSE_FILTER_IGNORE
		panel.add_child(count)
		var highlight := Panel.new()
		highlight.visible = false
		highlight.mouse_filter = Control.MOUSE_FILTER_IGNORE
		panel.add_child(highlight)
		_slot_nodes.append({"panel": panel, "icon": icon, "count": count, "highlight": highlight})

	_version_label = Label.new()
	_version_label.name = "VersionLabel"
	_version_label.text = BuildInfo.VERSION
	_version_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_version_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_version_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.45))
	_version_label.add_theme_font_size_override("font_size", 16)
	_layout_panel.add_child(_version_label)


func _make_frame() -> Panel:
	var panel := Panel.new()
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = COLOR_FRAME
	style.border_color = Color(0.5, 0.5, 0.55)
	style.set_border_width_all(2)
	panel.add_theme_stylebox_override("panel", style)
	return panel


func _layout() -> void:
	if _layout_panel == null or _slot_nodes.is_empty():
		return
	var panel_size := _layout_panel.size
	if panel_size == Vector2.ZERO and get_viewport() != null:
		# Not laid out yet; fall back to the viewport so the first deferred
		# pass already positions everything correctly.
		panel_size = get_viewport().get_visible_rect().size
	var w := panel_size.x
	var h := panel_size.y
	var slots_width := SLOT_SIZE * float(InventoryService.QUICK_SLOT_COUNT) \
		+ SLOT_GAP * float(InventoryService.QUICK_SLOT_COUNT - 1)
	var slots_x := (w - slots_width) * 0.5
	# Vertical centre of the bars aligns with the (taller) quick slots.
	var row_centre := h - ROW_MARGIN - SLOT_SIZE * 0.5
	var bar_y := row_centre - BAR_HEIGHT * 0.5
	_health_frame.position = Vector2(EDGE_MARGIN, bar_y)
	_health_frame.size = Vector2(BAR_WIDTH, BAR_HEIGHT)
	_mana_frame.position = Vector2(w - EDGE_MARGIN - BAR_WIDTH, bar_y)
	_mana_frame.size = Vector2(BAR_WIDTH, BAR_HEIGHT)
	for i: int in InventoryService.QUICK_SLOT_COUNT:
		var entry: Dictionary = _slot_nodes[i]
		var panel: Panel = entry["panel"]
		panel.position = Vector2(slots_x + float(i) * (SLOT_SIZE + SLOT_GAP), h - ROW_MARGIN - SLOT_SIZE)
		panel.size = Vector2(SLOT_SIZE, SLOT_SIZE)
		var icon: ColorRect = entry["icon"]
		icon.position = Vector2(6, 6)
		icon.size = Vector2(SLOT_SIZE - 12, SLOT_SIZE - 12)
		var count: Label = entry["count"]
		count.position = Vector2(-SLOT_SIZE + 4, SLOT_SIZE - 28.0)
		count.size = Vector2(SLOT_SIZE + 20, 24.0)
		var highlight: Panel = entry["highlight"]
		var hs := StyleBoxFlat.new()
		hs.bg_color = Color(0, 0, 0, 0)
		hs.border_color = COLOR_SELECTED
		hs.set_border_width_all(4)
		highlight.add_theme_stylebox_override("panel", hs)
		highlight.position = Vector2(-4, -4)
		highlight.size = Vector2(SLOT_SIZE + 8, SLOT_SIZE + 8)
	if _version_label != null:
		_version_label.position = Vector2(w - 216.0, 8.0)
		_version_label.size = Vector2(208.0, 20.0)
	# Keep fills sized after a resize.
	if stats != null:
		_refresh_health(stats.health, stats.max_health())
		_refresh_mana(stats.mana, stats.max_mana())


func _on_health_changed(current: float, maximum: float) -> void:
	_refresh_health(current, maximum)


func _on_mana_changed(current: float, maximum: float) -> void:
	_refresh_mana(current, maximum)


## Health fills from the outer left edge inward: left-anchored fill whose
## width tracks the ratio (retracts from the centre side on decrease).
func _refresh_health(current: float, maximum: float) -> void:
	if _health_fill == null:
		return
	var ratio := 0.0 if maximum <= 0.0 else clampf(current / maximum, 0.0, 1.0)
	_health_fill.position = Vector2(2, 2)
	_health_fill.size = Vector2((BAR_WIDTH - 4.0) * ratio, BAR_HEIGHT - 4.0)


## Mana fills from the outer right edge inward: right-anchored fill.
func _refresh_mana(current: float, maximum: float) -> void:
	if _mana_fill == null:
		return
	var ratio := 0.0 if maximum <= 0.0 else clampf(current / maximum, 0.0, 1.0)
	var width := (BAR_WIDTH - 4.0) * ratio
	_mana_fill.position = Vector2(BAR_WIDTH - 2.0 - width, 2)
	_mana_fill.size = Vector2(width, BAR_HEIGHT - 4.0)


func _refresh_slots() -> void:
	if inventory == null:
		return
	for i: int in InventoryService.QUICK_SLOT_COUNT:
		var entry: Dictionary = _slot_nodes[i]
		var icon: ColorRect = entry["icon"]
		var count: Label = entry["count"]
		var highlight: Panel = entry["highlight"]
		var item_id: String = inventory.quick_slots[i]
		highlight.visible = i == inventory.selected_quick
		if item_id.is_empty():
			icon.color = Color(0, 0, 0, 0)
			count.text = ""
			continue
		var definition := inventory.item_database.get_item(item_id)
		if definition == null:
			icon.color = COLOR_EMPTY
			count.text = ""
			continue
		match definition.consumable_effect:
			ItemDefinition.ConsumableEffect.HEALTH:
				icon.color = COLOR_HEALTH_ITEM
			ItemDefinition.ConsumableEffect.MANA:
				icon.color = COLOR_MANA_ITEM
			_:
				icon.color = COLOR_EMPTY
		var amount := _stack_count(item_id)
		count.text = str(amount) if amount > 1 else ""


func _stack_count(item_id: String) -> int:
	var total := 0
	for slot: int in InventoryService.SLOT_COUNT:
		var instance: ItemInstance = inventory.slots[slot]
		if instance != null and instance.base_id == item_id:
			total += instance.count
	return total


func _on_confirm(_index: int) -> void:
	if inventory != null:
		inventory.use_selected_quick()


func _on_damaged(_amount: int, _source: Node) -> void:
	_pulse(_health_frame, COLOR_HEALTH)


func _on_mana_rejected(_amount: int) -> void:
	_pulse(_mana_frame, Color(0.9, 0.9, 1.0))


func _on_item_used(slot: int, instance: ItemInstance) -> void:
	for i: int in InventoryService.QUICK_SLOT_COUNT:
		if inventory.quick_slots[i] == instance.base_id:
			_pulse(_slot_nodes[i]["panel"] as Panel, Color.WHITE)
			break


func _on_quick_use_failed(_index: int, _reason: String) -> void:
	var i := clampi(_index, 0, _slot_nodes.size() - 1)
	_pulse(_slot_nodes[i]["panel"] as Panel, Color(0.9, 0.4, 0.4))


func _pulse(node: CanvasItem, tint: Color) -> void:
	if node == null:
		return
	var original := node.modulate
	node.modulate = tint
	var tween := node.create_tween()
	tween.tween_property(node, "modulate", original, 0.18)
