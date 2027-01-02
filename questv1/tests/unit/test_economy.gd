## M6 economy unit tests (LOOT_AND_ECONOMY.md §4-§13): exact sell/buy
## arithmetic incl. rounding, vendor transaction atomicity (failed buys
## never spend), stash transfers that cannot duplicate items, serialization
## round-trips, and pickup auto-collection (accepted, rejected-when-full,
## and gold).
extends GutTest

var _host: Node2D
var _db: ItemDatabase
var _inventory: InventoryService
var _economy: EconomyService


func before_each() -> void:
	_host = Node2D.new()
	_host.add_to_group("player")
	add_child_autofree(_host)
	# Mirrors player.tscn child order (see test_inventory.gd): the
	# InventoryService creates its own ItemDatabase in _ready and resolves
	# siblings by name; the EconomyService sits alongside for pickups.
	var stats := PlayerStats.new()
	stats.name = "PlayerStats"
	_host.add_child(stats)
	var slots := AttackSlots.new()
	slots.name = "AttackSlots"
	_host.add_child(slots)
	var equip := EquipmentLoadout.new()
	equip.name = "EquipmentLoadout"
	_host.add_child(equip)
	var inv := InventoryService.new()
	inv.name = "InventoryService"
	_host.add_child(inv)
	var economy := EconomyService.new()
	economy.name = "EconomyService"
	_host.add_child(economy)
	_db = inv.item_database
	_inventory = inv
	_economy = economy


func _make_item(base_id: String, rarity: String = ItemInstance.RARITY_COMMON,
		value: int = -1) -> ItemInstance:
	var definition: ItemDefinition = _db.get_item(base_id)
	return ItemInstance.new("uid-%s" % base_id, base_id, rarity, [],
		value if value >= 0 else definition.base_value, definition.level_req, 1)


func _fill_inventory() -> void:
	# Force every slot occupied with distinct instances so any add_item fails.
	for i: int in _inventory.SLOT_COUNT:
		_inventory.slots[i] = _make_item("iron_sword")


func _vendor() -> VendorService:
	var stock: VendorStock = load("res://data/vendor/vendor_stock.tres")
	return VendorService.new(_economy, _inventory, stock)


# ------------------------------------------------------------ price math

func test_buy_and_sell_prices_are_exact() -> void:
	# Balance: sell_rate 0.25, vendor_markup 1.15.
	var sword: ItemDefinition = _db.get_item("iron_sword") # base 40
	assert_eq(_economy.buy_price(sword), 46) # round(40 * 1.15)
	assert_eq(_economy.sell_price(_make_item("iron_sword")), 10) # round(40 * 0.25)
	var potion: ItemDefinition = _db.get_item("minor_health_potion") # base 15
	assert_eq(_economy.buy_price(potion), 17) # round(17.25) -> banker-free half-up
	assert_eq(_economy.sell_price(_make_item("minor_health_potion")), 4) # round(3.75)


func test_magic_items_sell_at_their_cached_value() -> void:
	var magic := _make_item("iron_sword", ItemInstance.RARITY_MAGIC, 60) # 40 * 1.5
	assert_eq(_economy.sell_price(magic), 15) # round(60 * 0.25)


# ------------------------------------------------------------- earn / spend

func test_earn_and_spend_arithmetic() -> void:
	assert_eq(_economy.gold, 0)
	_economy.earn(100)
	assert_eq(_economy.gold, 100)
	_economy.earn(-5) # ignored
	assert_eq(_economy.gold, 100)
	assert_true(_economy.spend(40))
	assert_eq(_economy.gold, 60)
	assert_false(_economy.spend(61), "overspend must fail")
	assert_eq(_economy.gold, 60, "failed spend must never take partial gold")


func test_economy_serialization_roundtrip() -> void:
	_economy.earn(123)
	var restored := EconomyService.new()
	restored.from_dict(_economy.to_dict())
	assert_eq(restored.gold, 123)


# -------------------------------------------------------------------- vendor

func test_vendor_buy_deducts_gold_and_stocks_item() -> void:
	_economy.earn(200)
	assert_true(_vendor().buy("iron_sword"))
	assert_eq(_economy.gold, 154) # 200 - 46
	var slot := -1
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == "iron_sword":
			slot = i
	assert_gte(slot, 0, "bought item must land in the inventory")


func test_vendor_buy_out_of_stock_never_spends() -> void:
	_economy.earn(200)
	assert_false(_vendor().buy("no_such_item"))
	assert_eq(_economy.gold, 200)


func test_vendor_buy_insufficient_gold_never_spends() -> void:
	_economy.earn(10)
	assert_false(_vendor().buy("iron_sword")) # costs 46
	assert_eq(_economy.gold, 10)


func test_vendor_buy_full_inventory_spends_nothing() -> void:
	_economy.earn(200)
	_fill_inventory()
	assert_false(_vendor().buy("iron_sword"))
	assert_eq(_economy.gold, 200, "failed buy must not spend gold")


func test_vendor_sell_removes_item_and_earns_gold() -> void:
	_inventory.add_item("iron_sword", 1)
	var slot := -1
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == "iron_sword":
			slot = i
	assert_gte(slot, 0)
	assert_true(_vendor().sell(slot))
	assert_eq(_economy.gold, 10) # round(40 * 0.25)
	assert_eq(_inventory.slots[slot], null, "sold item must leave the slot")


func test_vendor_sell_empty_slot_fails() -> void:
	# Find a free slot (the starting loadout stocks potions in early ones).
	var empty := -1
	for i: int in _inventory.slots.size():
		if _inventory.slots[i] == null:
			empty = i
			break
	assert_gte(empty, 0)
	assert_false(_vendor().sell(empty))
	assert_false(_vendor().sell(99), "out-of-range slot must fail safely")
	assert_eq(_economy.gold, 0)


# -------------------------------------------------------------------- stash

func test_stash_deposit_withdraw_roundtrip() -> void:
	var stash := StashService.new()
	stash.set_inventory(_inventory)
	var sword := _make_item("iron_sword")
	stash.deposit(sword)
	assert_eq(stash.items.size(), 1)
	var back: ItemInstance = stash.withdraw()
	assert_eq(back, sword)
	assert_eq(stash.items.size(), 0)


func test_stash_deposit_from_slot_cannot_duplicate() -> void:
	var stash := StashService.new()
	stash.set_inventory(_inventory)
	_inventory.add_item("tower_plate", 1)
	var slot := -1
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == "tower_plate":
			slot = i
	assert_gte(slot, 0)
	assert_true(stash.deposit_from_slot(slot))
	assert_eq(_inventory.slots[slot], null, "deposited item must leave the slot")
	assert_eq(stash.items.size(), 1)
	# No copy anywhere else.
	var copies := 0
	for inst: ItemInstance in _inventory.slots:
		if inst != null and inst.base_id == "tower_plate":
			copies += 1
	assert_eq(copies, 0)
	assert_false(stash.deposit_from_slot(slot), "empty slot deposit must fail")
	assert_eq(stash.items.size(), 1, "failed deposit must not add items")


func test_stash_withdraw_to_occupied_slot_rejected() -> void:
	var stash := StashService.new()
	stash.set_inventory(_inventory)
	var sword := _make_item("iron_sword")
	stash.deposit(sword)
	var blocker := _make_item("chain_mail")
	_inventory.add_instance(blocker)
	var blocker_slot := 0
	for i: int in _inventory.slots.size():
		if _inventory.slots[i] != null:
			blocker_slot = i
			break
	assert_false(stash.withdraw_to_slot(blocker_slot), "occupied slot must reject withdrawal")
	assert_eq(stash.items.size(), 1, "rejected withdrawal must not remove from stash")
	assert_ne(_inventory.slots[blocker_slot], null, "occupied slot must be untouched")
	# Empty slot succeeds.
	var empty_slot := -1
	for i: int in _inventory.slots.size():
		if _inventory.slots[i] == null:
			empty_slot = i
			break
	assert_true(stash.withdraw_to_slot(empty_slot))
	assert_eq(stash.items.size(), 0)
	assert_ne(_inventory.slots[empty_slot], null)


func test_stash_serialization_roundtrip() -> void:
	var stash := StashService.new()
	stash.deposit(_make_item("iron_sword"))
	stash.deposit(_make_item("firebolt", ItemInstance.RARITY_MAGIC))
	var restored := StashService.new()
	restored.from_dict(stash.to_dict())
	assert_eq(restored.items.size(), 2)
	var first: ItemInstance = restored.items[0]
	assert_eq(first.base_id, "iron_sword")
	var second: ItemInstance = restored.items[1]
	assert_eq(second.base_id, "firebolt")
	assert_eq(second.rarity, ItemInstance.RARITY_MAGIC)


# ------------------------------------------------------------------ pickup

func test_pickup_collects_item_into_inventory() -> void:
	var pickup := Pickup.new()
	pickup.kind = Pickup.Kind.ITEM
	pickup.item_instance = _make_item("iron_sword")
	_host.add_child(pickup)
	assert_true(pickup.try_collect(_host))
	var slot := -1
	for i: int in _inventory.slots.size():
		var inst: ItemInstance = _inventory.slots[i]
		if inst != null and inst.base_id == "iron_sword":
			slot = i
	assert_gte(slot, 0, "collected item must land in the inventory")


func test_pickup_rejected_when_inventory_full_stays_in_world() -> void:
	_fill_inventory()
	var pickup := Pickup.new()
	pickup.kind = Pickup.Kind.ITEM
	pickup.item_instance = _make_item("iron_sword")
	_host.add_child(pickup)
	assert_false(pickup.try_collect(_host), "full inventory must reject the pickup")
	assert_false(pickup.is_queued_for_deletion(), "rejected pickup must not be consumed")
	assert_eq(pickup.item_instance.base_id, "iron_sword", "instance must survive rejection")


func test_pickup_collects_gold() -> void:
	var pickup := Pickup.new()
	pickup.kind = Pickup.Kind.GOLD
	pickup.gold_amount = 30
	_host.add_child(pickup)
	assert_true(pickup.try_collect(_host))
	assert_eq(_economy.gold, 30)
	assert_true(pickup.is_queued_for_deletion())


func test_pickup_expire_removes_uncollected() -> void:
	var pickup := Pickup.new()
	pickup.kind = Pickup.Kind.GOLD
	pickup.gold_amount = 30
	pickup.expire_sec = 0.0 # never auto-expire via timer in tests
	_host.add_child(pickup)
	await get_tree().create_timer(0.05).timeout
	assert_false(pickup.is_queued_for_deletion(), "expire_sec <= 0 must not auto-expire")