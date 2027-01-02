## M6 loot roller unit tests (LOOT_AND_ECONOMY.md §10, §13): drops always
## come from the table, magic rolls produce 1-3 unique pool-valid affixes
## with values inside their balance ranges, common drops (and ALL
## consumables) carry no affixes, cached values follow the rarity
## multiplier, whole-number affixes roll to integers, and fixed seeds are
## fully deterministic.
extends GutTest

const CHEST_TABLE := "res://data/loot_tables/lt_chest_common.tres"
const ENEMY_TABLE := "res://data/loot_tables/lt_wanderer_1.tres"

var _db: ItemDatabase
var _rarity: RarityConfig
var _economy: EconomyBalance
var _affix_balance: AffixBalance
var _chest: LootTable
var _enemy: LootTable


func before_each() -> void:
	_db = ItemDatabase.new()
	_db.name = "ItemDatabase"
	add_child_autofree(_db)
	_db.rebuild()
	_rarity = load("res://data/balance/rarity_config.tres")
	_economy = load("res://data/balance/economy_balance.tres")
	_affix_balance = load("res://data/balance/affix_balance.tres")
	_chest = load(CHEST_TABLE)
	_enemy = load(ENEMY_TABLE)


func _roller(seed_value: int = 1234) -> LootRoller:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	return LootRoller.new(_db, _rarity, _economy, _affix_balance, rng)


func _table_ids(table: LootTable) -> Array:
	var ids: Array = []
	for entry: Dictionary in table.entries:
		ids.append(str(entry.get("item_id", "")))
	return ids


# ------------------------------------------------------------------ validity

func test_drops_only_from_table_entries() -> void:
	var roller := _roller(11)
	var drops := 0
	for i: int in 200:
		var instance: ItemInstance = roller.roll_drop(_chest)
		# Chest presence chance is 1.0, so every roll must produce an item.
		assert_ne(instance, null, "chest presence chance 1.0 must always drop")
		assert_true(_table_ids(_chest).has(instance.base_id),
			"drop '%s' must be in table" % instance.base_id)
		assert_ne(_db.get_item(instance.base_id), null, "drop must reference a real item")
		drops += 1
	assert_eq(drops, 200)


func test_presence_roll_respects_chances() -> void:
	# Enemy presence is 0.25: over 400 rolls we expect both nulls and drops.
	var roller := _roller(22)
	var dropped := 0
	for i: int in 400:
		if roller.roll_drop(_enemy) != null:
			dropped += 1
	assert_gt(dropped, 40, "enemy presence roll must drop sometimes")
	assert_lt(dropped, 300, "enemy presence roll must skip often")


# -------------------------------------------------------------------- rarity

func test_consumables_are_always_common() -> void:
	var roller := _roller(33)
	var potion_rolls := 0
	for i: int in 300:
		var instance: ItemInstance = roller.roll_drop(_chest)
		var definition: ItemDefinition = _db.get_item(instance.base_id)
		if definition.category == ItemDefinition.Category.CONSUMABLE:
			potion_rolls += 1
			assert_eq(instance.rarity, ItemInstance.RARITY_COMMON,
				"consumables never roll magic affixes")
			assert_eq(instance.affixes.size(), 0)
	assert_gt(potion_rolls, 20, "potions must appear in 300 chest rolls")


func test_magic_drops_have_valid_unique_affixes() -> void:
	var roller := _roller(44)
	var magic_seen := 0
	var common_equippable_seen := 0
	for i: int in 300:
		var instance: ItemInstance = roller.roll_drop(_chest)
		var definition: ItemDefinition = _db.get_item(instance.base_id)
		if not definition.is_equippable():
			continue
		if instance.rarity == ItemInstance.RARITY_MAGIC:
			magic_seen += 1
			assert_gte(instance.affixes.size(), _rarity.magic_affix_min)
			assert_lte(instance.affixes.size(), _rarity.magic_affix_max)
			var seen: Array = []
			var pool: int = AffixRegistry.pool_for_category(definition.category)
			for affix: Dictionary in instance.affixes:
				var affix_id := str(affix.get("id", ""))
				assert_true(AffixRegistry.has_affix(affix_id), "unknown affix '%s'" % affix_id)
				assert_false(seen.has(affix_id), "duplicate affix '%s' on one item" % affix_id)
				seen.append(affix_id)
				assert_true(pool in AffixRegistry.get_affix(affix_id).get("pools", []),
					"affix '%s' not allowed on pool %d" % [affix_id, pool])
				var r: Vector2 = _affix_balance.get_range(affix_id)
				var value: float = float(affix.get("value", 0.0))
				assert_gte(value, r.x - 0.0001, "affix value below range min")
				assert_lte(value, r.y + 0.0001, "affix value above range max")
		else:
			common_equippable_seen += 1
			assert_eq(instance.affixes.size(), 0, "common items carry no affixes")
	assert_gt(magic_seen, 20, "magic rolls must occur at the configured chance")
	assert_gt(common_equippable_seen, 20, "common rolls must occur too")


func test_whole_number_affixes_roll_to_integers() -> void:
	var roller := _roller(55)
	var integer_affix_seen := 0
	for i: int in 300:
		var instance: ItemInstance = roller.roll_drop(_chest)
		if instance.rarity != ItemInstance.RARITY_MAGIC:
			continue
		for affix: Dictionary in instance.affixes:
			var r: Vector2 = _affix_balance.get_range(str(affix.get("id", "")))
			if r.x < 1.0:
				continue # percent affixes stay fractional
			integer_affix_seen += 1
			var value: float = float(affix.get("value", 0.0))
			assert_true(absf(value - floorf(value)) < 0.0001,
				"whole-number affix value '%s' must be an integer" % str(value))
	assert_gt(integer_affix_seen, 10, "integer affixes must be exercised")


# --------------------------------------------------------------------- value

func test_value_cached_from_rarity_multiplier() -> void:
	var roller := _roller(66)
	for i: int in 100:
		var instance: ItemInstance = roller.roll_drop(_chest)
		var definition: ItemDefinition = _db.get_item(instance.base_id)
		var multiplier: float = _economy.rarity_multiplier_magic \
			if instance.rarity == ItemInstance.RARITY_MAGIC \
			else _economy.rarity_multiplier_common
		assert_eq(instance.value, int(roundf(float(definition.base_value) * multiplier)),
			"value must equal base_value * rarity multiplier")
		assert_eq(instance.count, 1)
		assert_eq(instance.level_req, definition.level_req)


# --------------------------------------------------------------- determinism

func test_fixed_seed_is_deterministic() -> void:
	var a := _roller(777)
	var b := _roller(777)
	for i: int in 100:
		var ia: ItemInstance = a.roll_drop(_enemy)
		var ib: ItemInstance = b.roll_drop(_enemy)
		if ia == null or ib == null:
			assert_eq(ia == null, ib == null, "same seed must produce identical roll results")
			continue
		assert_eq(ia.uid, ib.uid)
		assert_eq(ia.base_id, ib.base_id)
		assert_eq(ia.rarity, ib.rarity)
		assert_eq(ia.value, ib.value)
		assert_eq(ia.affixes, ib.affixes)


func test_different_seeds_diverge() -> void:
	# Not a strict guarantee, but with 200 rolls two different seeds must
	# not produce byte-identical streams.
	var a := _roller(1)
	var b := _roller(2)
	var identical := true
	for i: int in 200:
		var ia: ItemInstance = a.roll_drop(_enemy)
		var ib: ItemInstance = b.roll_drop(_enemy)
		if ia == null or ib == null:
			if (ia == null) != (ib == null):
				identical = false
			continue
		if ia.base_id != ib.base_id or ia.rarity != ib.rarity or ia.value != ib.value:
			identical = false
	assert_false(identical, "different seeds must eventually diverge")


# --------------------------------------------------------------- data sanity

func test_drop_tables_reference_real_items() -> void:
	for table: LootTable in [_chest, _enemy]:
		for item_id: String in _table_ids(table):
			assert_ne(_db.get_item(item_id), null,
				"%s entry references missing item '%s'" % [table.id, item_id])