## M7 showcase level: one scene exercising every persistence and interaction
## feature at once (WORLD_AND_PROGRESS.md + LOOT_AND_ECONOMY.md §7):
##   - vendor and stash stations (interact with E, panels via TradePanel)
##   - two chests (stay opened), one secret (stays discovered)
##   - one checkpoint (session-only) and one hazard (death rules §5)
##   - regular enemies via a spawn config REUSING wanderer_1 (reuse proof)
##   - a level exit marker (emit-only for now)
## Grey-box per ART_AND_VISUALS.md. Content is code-built on top of the
## minimal scene (ground, SpawnPoint, Camera2D) like enemy_arena.
class_name ShowcaseLevel
extends LevelBase

@export var showcase_spawn: EnemySpawnConfig = preload("res://data/enemies/spawn_showcase.tres")
@export var chest_scene: PackedScene = preload("res://scenes/world/chest.tscn")
@export var chest_table: LootTable = preload("res://data/loot_tables/lt_chest_common.tres")
@export var vendor_stock: VendorStock = preload("res://data/vendor/vendor_stock.tres")

var vendor_panel: VendorPanel
var stash_panel: StashPanel

var _vendor_station: InteractStation
var _stash_station: InteractStation


func _ready() -> void:
	_add_reuse_spawn()
	_build_stations()
	_build_chests()
	_build_checkpoint()
	_build_secret()
	_build_hazard()
	_build_panels()
	_build_exit()
	super._ready()
	# The player is added deferred by LevelBase; wire the panels once it exists.
	_wire_panels.call_deferred()


func _add_reuse_spawn() -> void:
	if showcase_spawn != null and spawn_configs.is_empty():
		spawn_configs.append(showcase_spawn)


# ---------------------------------------------------------------- helpers

func _add_shape(area: Area2D, size: Vector2) -> void:
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = size
	shape.shape = rect
	area.add_child(shape)


func _add_visual(area: Area2D, color: Color, width: float, height: float) -> void:
	var visual := ColorRect.new()
	visual.name = "Visual"
	visual.offset_left = -width * 0.5
	visual.offset_top = -height
	visual.offset_right = width * 0.5
	visual.offset_bottom = 0.0
	visual.color = color
	area.add_child(visual)


# ---------------------------------------------------------------- content

func _build_stations() -> void:
	_vendor_station = InteractStation.new()
	_vendor_station.station_name = "Vendor"
	_vendor_station.prompt_hint = "buy and sell"
	_vendor_station.collision_layer = 0
	_vendor_station.collision_mask = 1
	_add_shape(_vendor_station, Vector2(120, 160))
	_vendor_station.position = Vector2(1000, 1280)
	add_child(_vendor_station)

	_stash_station = InteractStation.new()
	_stash_station.station_name = "Stash"
	_stash_station.prompt_hint = "store your loot"
	_stash_station.collision_layer = 0
	_stash_station.collision_mask = 1
	_add_shape(_stash_station, Vector2(120, 160))
	_stash_station.position = Vector2(1300, 1280)
	add_child(_stash_station)


func _build_chests() -> void:
	var first: Chest = chest_scene.instantiate()
	first.chest_id = "showcase_chest_1"
	first.loot_table = chest_table
	first.position = Vector2(1900, 1260)
	add_child(first)
	var second: Chest = chest_scene.instantiate()
	second.chest_id = "showcase_chest_2"
	second.loot_table = chest_table
	second.position = Vector2(5000, 1260)
	add_child(second)


func _build_checkpoint() -> void:
	var checkpoint := Checkpoint.new()
	checkpoint.checkpoint_id = "showcase_cp_1"
	checkpoint.collision_layer = 0
	checkpoint.collision_mask = 1
	_add_shape(checkpoint, Vector2(96, 160))
	checkpoint.position = Vector2(2600, 1280)
	var marker := Marker2D.new()
	marker.name = "RespawnMarker"
	marker.position = Vector2(0, -8)
	checkpoint.add_child(marker)
	add_child(checkpoint)


func _build_secret() -> void:
	var secret := SecretArea.new()
	secret.secret_id = "showcase_secret_1"
	secret.collision_layer = 0
	secret.collision_mask = 1
	_add_shape(secret, Vector2(120, 120))
	secret.position = Vector2(5600, 1220)
	_add_visual(secret, Color(0.45, 0.6, 0.45, 0.6), 80.0, 100.0)
	add_child(secret)


func _build_hazard() -> void:
	var hazard := Hazard.new()
	hazard.collision_layer = 0
	hazard.collision_mask = 1
	_add_shape(hazard, Vector2(200, 32))
	hazard.position = Vector2(3800, 1264)
	_add_visual(hazard, Color(0.8, 0.3, 0.25, 0.8), 200.0, 16.0)
	add_child(hazard)


func _build_exit() -> void:
	var exit := LevelExit.new()
	# Dev level: no target scene; the exit just emits.
	exit.collision_layer = 0
	exit.collision_mask = 1
	_add_shape(exit, Vector2(96, 160))
	exit.position = Vector2(6100, 1200)
	add_child(exit)


# ---------------------------------------------------------------- panels

func _build_panels() -> void:
	vendor_panel = VendorPanel.new()
	add_child(vendor_panel)
	stash_panel = StashPanel.new()
	add_child(stash_panel)
	vendor_panel.closed.connect(_on_panel_closed)
	stash_panel.closed.connect(_on_panel_closed)
	_vendor_station.interacted.connect(_on_vendor_station)
	_stash_station.interacted.connect(_on_stash_station)


func _wire_panels() -> void:
	if _player == null:
		push_error("ShowcaseLevel: player missing when wiring panels.")
		return
	var inventory := _player.get_node_or_null(^"InventoryService") as InventoryService
	var economy := _player.get_node_or_null(^"EconomyService") as EconomyService
	vendor_panel.setup(economy, inventory, vendor_stock)
	stash_panel.setup(inventory)


func _on_vendor_station(_station: InteractStation) -> void:
	if stash_panel.is_open():
		stash_panel.close_panel()
	if vendor_panel.is_open():
		vendor_panel.close_panel()
		return
	vendor_panel.open_panel()
	_set_player_frozen(true)


func _on_stash_station(_station: InteractStation) -> void:
	if vendor_panel.is_open():
		vendor_panel.close_panel()
	if stash_panel.is_open():
		stash_panel.close_panel()
		return
	stash_panel.open_panel()
	_set_player_frozen(true)


func _on_panel_closed(_panel: TradePanel) -> void:
	_set_player_frozen(false)


func _set_player_frozen(frozen: bool) -> void:
	if _player == null:
		return
	_player.input_enabled = not frozen
	if frozen:
		_player.velocity.x = 0.0