## Diagnostic (not shipped in gameplay): boots the Feel Lab, waits a few
## frames, then prints the real on-screen geometry of the M5 HUD nodes.
## Run: godot --headless --path questv1 -s res://tools/check_hud_layout.gd
extends SceneTree

var _frames: int = 0


func _initialize() -> void:
	var packed := load("res://scenes/levels/combat_feel_lab.tscn") as PackedScene
	if packed == null:
		push_error("check_hud_layout: could not load combat_feel_lab.tscn")
		return
	root.add_child(packed.instantiate())


func _process(_delta: float) -> bool:
	_frames += 1
	if _frames == 5:
		for p in get_nodes_in_group("player"):
			var hud := p.get_node_or_null(^"Hud") as CanvasLayer
			if hud == null:
				continue
			var layout := hud.get_node_or_null(^"Layout") as Control
			if layout == null:
				continue
			layout.resized.connect(func() -> void: print("  [probe] Layout.resized fired, size=", layout.size))
			print("[probe] Layout size at frame 5: ", layout.size)
	if _frames < 30:
		return false
	_report()
	for p in get_nodes_in_group("player"):
		var hud := p.get_node_or_null(^"Hud") as CanvasLayer
		if hud == null:
			continue
		print("[probe] calling _layout() manually...")
		hud.call("_layout")
		var layout := hud.get_node_or_null(^"Layout") as Control
		var hb := layout.get_node_or_null(^"HealthBar") as Control
		print("[probe] after manual _layout: HealthBar pos=", hb.position, " size=", hb.size)
	return true


func _report() -> void:
	print("viewport size: ", root.get_viewport().get_visible_rect().size)
	var players := get_nodes_in_group("player")
	print("player count: ", players.size())
	for p in players:
		var hud := p.get_node_or_null(^"Hud") as CanvasLayer
		if hud == null:
			print("  player has no Hud node")
			continue
		print("  Hud layer=", hud.layer, " visible=", hud.visible)
		var layout := hud.get_node_or_null(^"Layout") as Control
		if layout == null:
			print("    no Layout panel")
			continue
		print("    Layout size=", layout.size, " pos=", layout.position)
		for name: String in ["HealthBar", "ManaBar", "QuickSlot0", "QuickSlot3"]:
			var n := layout.get_node_or_null(NodePath(name)) as Control
			if n == null:
				print("      ", name, ": MISSING")
			else:
				print("      ", name, " pos=", n.position, " size=", n.size, " visible=", n.visible)
		for bar_name: String in ["HealthBar", "ManaBar"]:
			var frame := layout.get_node_or_null(NodePath(bar_name)) as Control
			if frame == null:
				continue
			for child in frame.get_children():
				var c := child as Control
				print("        ", bar_name, "/", c.name, " pos=", c.position, " size=", c.size)
	quit()