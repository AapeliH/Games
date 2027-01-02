## World-side loot helpers: builds rollers from scene state (the player's
## ItemDatabase + the GameRng "loot" stream, per ARCHITECTURE.md) and spawns
## rolled drops as Pickup nodes. Static so enemies and chests share one path.
class_name LootSpawner
extends RefCounted

const PICKUP_SCENE := preload("res://scenes/world/pickup.tscn")
const RARITY_CFG: RarityConfig = preload("res://data/balance/rarity_config.tres")
const ECONOMY_CFG: EconomyBalance = preload("res://data/balance/economy_balance.tres")
const AFFIX_CFG: AffixBalance = preload("res://data/balance/affix_balance.tres")


## Roller wired to a player node: item database from its InventoryService,
## RNG from the GameRng "loot" stream. Falls back to a fixed seed off-tree
## (unit tests / headless scenes without the autoload).
static func build_roller(player: Node) -> LootRoller:
	var db: ItemDatabase = null
	if is_instance_valid(player):
		var inventory := player.get_node_or_null(^"InventoryService") as InventoryService
		if inventory != null:
			db = inventory.item_database
	return LootRoller.new(db, RARITY_CFG, ECONOMY_CFG, AFFIX_CFG, _loot_rng(player))


## Roller over an explicit database + rng (tests, tools).
static func build_roller_with(item_db: ItemDatabase, rng: RandomNumberGenerator) -> LootRoller:
	return LootRoller.new(item_db, RARITY_CFG, ECONOMY_CFG, AFFIX_CFG, rng)


static func _loot_rng(player: Node) -> RandomNumberGenerator:
	if is_instance_valid(player) and player.get_tree() != null:
		var game_rng := player.get_tree().root.get_node_or_null(^"GameRng")
		if game_rng != null and game_rng.has_method("stream"):
			return game_rng.stream("loot")
	var fallback := RandomNumberGenerator.new()
	fallback.seed = 0
	return fallback


## Rolls `table` once; when an item drops, spawns it as a Pickup under
## `parent` at `world_pos`. Returns the instance or null (no drop).
static func roll_and_spawn(table: LootTable, roller: LootRoller,
		world_pos: Vector2, parent: Node) -> ItemInstance:
	var instance: ItemInstance = roller.roll_drop(table)
	if instance == null:
		return null
	spawn_item_pickup(instance, world_pos, parent)
	return instance


static func spawn_item_pickup(instance: ItemInstance, world_pos: Vector2, parent: Node) -> Pickup:
	var pickup := PICKUP_SCENE.instantiate() as Pickup
	pickup.kind = Pickup.Kind.ITEM
	pickup.item_instance = instance
	parent.add_child(pickup)
	pickup.global_position = world_pos
	return pickup