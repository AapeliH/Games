## Loads all ItemDefinitions from res://data/items/ and exposes them by ID.
## Content is data, never code: adding an item is adding a .tres file.
class_name ItemDatabase
extends Node

var _definitions_by_id: Dictionary = {}


func _ready() -> void:
	rebuild()


## Re-scans the item directory. Called automatically on ready; also exposed
## for tests and for hot content checks.
func rebuild() -> void:
	_definitions_by_id.clear()
	var dir := DirAccess.open("res://data/items/")
	if dir == null:
		push_error("ItemDatabase: could not open res://data/items/")
		return
	dir.list_dir_begin()
	var file_name := dir.get_next()
	while file_name != "":
		if not dir.current_is_dir() and file_name.ends_with(".tres"):
			var resource := load("res://data/items/" + file_name)
			if resource is ItemDefinition:
				var definition: ItemDefinition = resource
				if definition.id.is_empty():
					push_error("ItemDatabase: item in %s has no id" % file_name)
				elif _definitions_by_id.has(definition.id):
					push_error("ItemDatabase: duplicate item id '%s' (%s vs %s)" % [
						definition.id, _definitions_by_id[definition.id].resource_path, resource.resource_path])
				else:
					_definitions_by_id[definition.id] = definition
			# LoadoutPreset resources live in the same folder and are skipped here.
		file_name = dir.get_next()
	dir.list_dir_end()


func has_item(item_id: String) -> bool:
	return _definitions_by_id.has(item_id)


func get_item(item_id: String) -> ItemDefinition:
	return _definitions_by_id.get(item_id, null)


func all_items() -> Array:
	return _definitions_by_id.values()
