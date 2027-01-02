## Vendor UI (M7, LOOT_AND_ECONOMY.md §7): a TradePanel with two sections —
## the shop stock (confirm to buy) and the player's bag (confirm to sell).
## All rules stay in VendorService/EconomyService; this panel only presents
## rows and forwards intents. Gold display refreshes on gold_changed.
class_name VendorPanel
extends TradePanel

var _economy: EconomyService
var _inventory: InventoryService
var _stock: VendorStock
var _vendor: VendorService
## Flattened parallel data for confirmation: shop rows first, bag rows after.
var _shop_ids: Array[String] = []
var _bag_slots: Array[int] = []


func setup(p_economy: EconomyService, p_inventory: InventoryService, p_stock: VendorStock) -> void:
	_economy = p_economy
	_inventory = p_inventory
	if p_stock != null:
		_stock = p_stock
		_vendor = VendorService.new(p_economy, p_inventory, p_stock)
		if _economy != null and not _economy.gold_changed.is_connected(_on_gold_changed):
			_economy.gold_changed.connect(_on_gold_changed)
		if _inventory != null and not _inventory.inventory_changed.is_connected(_on_inventory_changed):
			_inventory.inventory_changed.connect(_on_inventory_changed)


func _populate() -> void:
	if _title_label != null:
		_title_label.text = "Vendor"
	sections.clear()
	section_rows.clear()
	_shop_ids.clear()
	_bag_slots.clear()
	var shop_labels: Array[String] = []
	var bag_labels: Array[String] = []
	if _vendor != null and _inventory != null and _inventory.item_database != null:
		if _stock != null:
			for base_id: String in _stock.item_ids:
				var definition: ItemDefinition = _inventory.item_database.get_item(base_id)
				if definition == null:
					continue
				var price: int = _economy.buy_price(definition) if _economy != null \
					else definition.base_value
				shop_labels.append("%s - buy %dg" % [definition.display_name, price])
				_shop_ids.append(base_id)
		for slot: int in _inventory.slots.size():
			var instance: ItemInstance = _inventory.slots[slot]
			if instance == null:
				continue
			var definition2: ItemDefinition = _inventory.item_database.get_item(instance.base_id)
			var name_text: String = definition2.display_name if definition2 != null else instance.base_id
			var sell_price: int = _economy.sell_price(instance) if _economy != null else instance.value
			var count_text: String = " x%d" % instance.count if instance.count > 1 else ""
			bag_labels.append("%s%s - sell %dg" % [name_text, count_text, sell_price])
			_bag_slots.append(slot)
	sections.append("Shop")
	section_rows.append(shop_labels)
	sections.append("Your items")
	section_rows.append(bag_labels)
	_refresh_info()


func _activate(index: int) -> void:
	if _vendor == null:
		return
	if index < _shop_ids.size():
		_vendor.buy(_shop_ids[index])
	elif index - _shop_ids.size() < _bag_slots.size():
		_vendor.sell(_bag_slots[index - _shop_ids.size()])
	_refresh_in_place()


func _on_gold_changed(_amount: int) -> void:
	_refresh_info()


func _on_inventory_changed() -> void:
	if is_open():
		_refresh_in_place()


func _refresh_info() -> void:
	set_info_text("Gold: %d" % (_economy.gold if _economy != null else 0))


func _refresh_in_place() -> void:
	var keep := selected
	_populate()
	_rebuild_rows()
	selected = clampi(keep, 0, maxi(0, _row_nodes.size() - 1))
	_update_highlight()