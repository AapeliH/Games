## Loads all ItemDefinitions from res://data/items/ and exposes them by ID.
## Content is data, never code: adding an item is adding a .tres file.
class_name ItemDatabase
extends Node

var _definitions_by_id: Dictionary = {}


func _ready() -> void:
	rebuild()


const DIR := "res://data/items"

## Re-scans the item directory. Called automatically on ready; also exposed
## for tests and for hot content checks. Uses DirAccess.get_files_at() (the
## same pattern ContentValidator uses) because the list_dir_begin()/
## current_is_dir() loop silently returns nothing on the packed filesystem
## of exported builds (web export bug observed 2027-01-02).
func rebuild() -> void:
	_definitions_by_id.clear()
	if not DirAccess.dir_exists_absolute(DIR):
		push_error("ItemDatabase: could not open %s" % DIR)
		return
	for file_name: String in DirAccess.get_files_at(DIR):
		# Exported builds rename text resources to *.remap in directory
		# listings; load() still resolves the original .tres path transparently.
		var base_name := file_name.trim_suffix(".remap")
		if not base_name.ends_with(".tres"):
			continue
		var resource := load(DIR.path_join(base_name))
		if resource is ItemDefinition:
			var definition: ItemDefinition = resource
			if definition.id.is_empty():
				push_error("ItemDatabase: item in %s has no id" % base_name)
			elif _definitions_by_id.has(definition.id):
				push_error("ItemDatabase: duplicate item id '%s' (%s vs %s)" % [
					definition.id, _definitions_by_id[definition.id].resource_path, resource.resource_path])
			else:
				_definitions_by_id[definition.id] = definition
		# LoadoutPreset resources live in the same folder and are skipped here.


func has_item(item_id: String) -> bool:
	return _definitions_by_id.has(item_id)


func get_item(item_id: String) -> ItemDefinition:
	return _definitions_by_id.get(item_id, null)


func all_items() -> Array:
	return _definitions_by_id.values()
