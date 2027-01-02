## Vendor buy/sell logic (LOOT_AND_ECONOMY.md §7). Pure logic with injected
## dependencies — the vendor NPC scene (M6 UI pass) drives this. Buying checks
## gold AND inventory capacity before anything changes, so a failed buy never
## spends gold. Selling takes the instance out of a slot and pays sell_price.
class_name VendorService
extends RefCounted

var _economy: EconomyService
var _inventory: InventoryService
var _stock: VendorStock


func _init(p_economy: EconomyService, p_inventory: InventoryService, p_stock: VendorStock) -> void:
	_economy = p_economy
	_inventory = p_inventory
	_stock = p_stock


## Buys one unit of `base_id` from the vendor stock. Returns false without
## touching gold or inventory when: not in stock, unknown item, not enough
## gold, or inventory full.
func buy(base_id: String) -> bool:
	if _economy == null or _inventory == null or _stock == null:
		return false
	if not _stock.has_item(base_id):
		_economy.transaction_failed.emit("not in stock")
		return false
	var definition: ItemDefinition = _inventory.item_database.get_item(base_id)
	if definition == null:
		push_error("VendorService: stock item '%s' has no definition." % base_id)
		return false
	var price: int = _economy.buy_price(definition)
	if price > _economy.gold:
		_economy.transaction_failed.emit("not enough gold")
		return false
	# add_instance emits pickup_rejected("inventory full") on failure; the
	# gold check above already ran, and spend happens only after the item fits.
	if not _inventory.add_item(base_id, 1):
		return false
	_economy.spend(price)
	return true


## Sells the instance in `slot` for its cached sell price. Returns false when
## the slot is empty or out of range; nothing changes on failure.
func sell(slot: int) -> bool:
	if _economy == null or _inventory == null:
		return false
	var instance: ItemInstance = _inventory.take_from_slot(slot)
	if instance == null:
		return false
	_economy.earn(_economy.sell_price(instance))
	return true