## Loot roller (LOOT_AND_ECONOMY.md §10 resolution order):
## presence roll -> rarity roll -> affix count -> affix values -> instance
## with cached value. Deterministic: all randomness comes from the injected
## RandomNumberGenerator (never global randi). Affix ids and pool filtering
## come from AffixRegistry; roll ranges from AffixBalance.
class_name LootRoller
extends RefCounted

var _items: ItemDatabase
var _rarity: RarityConfig
var _economy: EconomyBalance
var _affix_balance: AffixBalance
var _rng: RandomNumberGenerator


func _init(p_items: ItemDatabase, p_rarity: RarityConfig, p_economy: EconomyBalance,
		p_affix_balance: AffixBalance, p_rng: RandomNumberGenerator) -> void:
	_items = p_items
	_rarity = p_rarity
	_economy = p_economy
	_affix_balance = p_affix_balance
	_rng = p_rng


## Rolls a full drop from `table`. Returns null when the presence roll fails.
func roll_drop(table: LootTable) -> ItemInstance:
	if table == null or _items == null or table.entries.is_empty():
		return null
	var is_chest: bool = table.drop_source == LootTable.Source.CHEST
	var presence: float = _rarity.item_chance_chest if is_chest else _rarity.item_chance_regular_enemy
	if _rng.randf() >= presence:
		return null
	var base_id: String = _pick_weighted_item_id(table)
	var definition: ItemDefinition = _items.get_item(base_id)
	if definition == null:
		push_error("LootRoller: table '%s' references unknown item '%s'." % [table.id, base_id])
		return null
	var rarity: String = ItemInstance.RARITY_COMMON
	var affixes: Array = []
	var magic_chance: float = _rarity.magic_chance_chest if is_chest else _rarity.magic_chance_regular_enemy
	## Only equippable items can roll affixes; consumables stay common (§2).
	if definition.is_equippable() and _rng.randf() < magic_chance:
		rarity = ItemInstance.RARITY_MAGIC
		affixes = _roll_affixes(definition.category)
	var multiplier: float = _economy.rarity_multiplier_magic if rarity == ItemInstance.RARITY_MAGIC \
		else _economy.rarity_multiplier_common
	var value: int = int(roundf(float(definition.base_value) * multiplier))
	return ItemInstance.new(ItemInstance.generate_uid(_rng), definition.id, rarity,
		affixes, value, definition.level_req, 1)


## Rolls affixes for a magic item: count from the weighted distribution, then
## unique affix ids restricted to the item's equipment pool, each with a value
## rolled inside its AffixBalance range (§3).
func _roll_affixes(category: int) -> Array:
	var pool: int = AffixRegistry.pool_for_category(category)
	var count: int = _roll_affix_count()
	count = mini(count, _candidate_ids(pool).size())
	var candidates: Array = _candidate_ids(pool)
	# Shuffle-free partial selection: pick unique ids one at a time.
	var picked: Array = []
	var picked_ids: Array = []
	var attempts: int = 0
	while picked.size() < count and attempts < candidates.size() * 4:
		attempts += 1
		var id: String = candidates[_rng.randi_range(0, candidates.size() - 1)]
		if id in picked_ids:
			continue
		picked_ids.append(id)
		var range: Vector2 = _affix_balance.get_range(id)
		var value: float = _rng.randf_range(range.x, range.y)
		if range.x >= 1.0:
			# Whole-number affixes (max_health etc.) roll to integer points.
			value = float(roundf(value))
		picked.append({"id": id, "value": value})
	return picked


## Weighted roll over RarityConfig.affix_count_weights, indexed from
## magic_affix_min: weight i means (magic_affix_min + i) affixes.
func _roll_affix_count() -> int:
	var weights: PackedInt32Array = _rarity.affix_count_weights
	var total: int = 0
	for w: int in weights:
		total += w
	if total <= 0:
		return _rarity.magic_affix_min
	var roll: int = _rng.randi_range(1, total)
	var acc: int = 0
	for i: int in weights.size():
		acc += weights[i]
		if roll <= acc:
			return clampi(_rarity.magic_affix_min + i,
				_rarity.magic_affix_min, _rarity.magic_affix_max)
	return _rarity.magic_affix_max


## Registry affix ids allowed on `pool` that also have a configured roll range.
func _candidate_ids(pool: int) -> Array:
	var ids: Array = []
	for affix_id: String in AffixRegistry.AFFIXES:
		var affix: Dictionary = AffixRegistry.get_affix(affix_id)
		if pool in affix.get("pools", []) and _affix_balance.has_range(affix_id):
			ids.append(affix_id)
	return ids


func _pick_weighted_item_id(table: LootTable) -> String:
	var total: int = 0
	for entry: Dictionary in table.entries:
		total += maxi(int(entry.get("weight", 0)), 0)
	if total <= 0:
		push_error("LootRoller: table '%s' has no positive weights." % table.id)
		return ""
	var roll: int = _rng.randi_range(1, total)
	var acc: int = 0
	for entry: Dictionary in table.entries:
		acc += maxi(int(entry.get("weight", 0)), 0)
		if roll <= acc:
			return str(entry.get("item_id", ""))
	return str(table.entries[-1].get("item_id", ""))