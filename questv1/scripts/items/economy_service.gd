## Gold wallet and price math (LOOT_AND_ECONOMY.md §6, §7). Gold does not
## consume inventory slots. Prices are cached on instances at creation
## (`value`); selling never recalculates from affixes.
class_name EconomyService
extends Node

signal gold_changed(amount: int)
signal transaction_failed(reason: String)

@export var balance: EconomyBalance = preload("res://data/balance/economy_balance.tres")

var gold: int = 0


func earn(amount: int) -> void:
	if amount <= 0:
		return
	gold += amount
	gold_changed.emit(gold)


## Returns false (and emits transaction_failed) when gold is insufficient;
## gold never goes negative and is never partially spent.
func spend(amount: int) -> bool:
	if amount < 0:
		return false
	if amount > gold:
		transaction_failed.emit("not enough gold")
		return false
	gold -= amount
	gold_changed.emit(gold)
	return true


## sell_price = round(item_value * sell_rate) — LOOT_AND_ECONOMY.md §6.
func sell_price(instance: ItemInstance) -> int:
	if instance == null or balance == null:
		return 0
	return int(roundf(float(instance.value) * balance.sell_rate))


## buy_price = base_value * vendor_markup — LOOT_AND_ECONOMY.md §7.
func buy_price(definition: ItemDefinition) -> int:
	if definition == null or balance == null:
		return 0
	return int(roundf(float(definition.base_value) * balance.vendor_markup))


func to_dict() -> Dictionary:
	return {"gold": gold}


func from_dict(data: Dictionary) -> void:
	gold = int(data.get("gold", 0))
	gold_changed.emit(gold)