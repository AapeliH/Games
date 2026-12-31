## Generic Stat Engine (STATS_AND_DAMAGE.md §3).
## Single source of truth for stat resolution:
##   final = (base + sum_flat) * (1 + sum_percent)
## Stats are NEVER mutated directly by equipment/buffs/UI: those register
## modifier SOURCES here; every consumer reads resolved values only.
## Resolution is cached and recomputed lazily after any change.
class_name StatEngine
extends Node

signal stat_changed(stat_name: StringName, old_value: float, new_value: float)

var _base: Dictionary = {}        # StringName -> float
var _flat: Dictionary = {}        # StringName -> {source_id -> float}
var _percent: Dictionary = {}     # StringName -> {source_id -> float}
var _cache: Dictionary = {}       # StringName -> resolved float
var _dirty := true


func has_stat(stat_name: StringName) -> bool:
	return _base.has(stat_name)


func get_base_stat(stat_name: StringName) -> float:
	return float(_base.get(stat_name, 0.0))


func set_base_stat(stat_name: StringName, value: float) -> void:
	_base[stat_name] = value
	_dirty = true


## Adds delta to the current base value (level growth, etc.).
func bump_base_stat(stat_name: StringName, delta: float) -> void:
	set_base_stat(stat_name, get_base_stat(stat_name) + delta)


## Registers a flat modifier owned by `source_id` (e.g. &"equip_weapon").
## Re-registering the same source+stat replaces that source's contribution.
func add_flat_modifier(source_id: StringName, stat_name: StringName, value: float) -> void:
	if not _flat.has(stat_name):
		_flat[stat_name] = {}
	_flat[stat_name][source_id] = value
	_dirty = true


func add_percent_modifier(source_id: StringName, stat_name: StringName, value: float) -> void:
	if not _percent.has(stat_name):
		_percent[stat_name] = {}
	_percent[stat_name][source_id] = value
	_dirty = true


## Removes every modifier contribution owned by `source_id` (unequip etc.).
func remove_source(source_id: StringName) -> void:
	var changed := false
	for stat_map: Dictionary in [_flat, _percent]:
		for stat_name: StringName in stat_map.keys():
			if stat_map[stat_name].has(source_id):
				stat_map[stat_name].erase(source_id)
				changed = true
	if changed:
		_dirty = true


func get_resolved(stat_name: StringName) -> float:
	if _dirty:
		_recompute()
	return float(_cache.get(stat_name, 0.0))


func get_all_resolved() -> Dictionary:
	if _dirty:
		_recompute()
	return _cache.duplicate()


func _recompute() -> void:
	var new_cache: Dictionary = {}
	for stat_name: StringName in _base.keys():
		var flat_sum := 0.0
		if _flat.has(stat_name):
			for source_value: float in _flat[stat_name].values():
				flat_sum += source_value
		var percent_sum := 0.0
		if _percent.has(stat_name):
			for source_value: float in _percent[stat_name].values():
				percent_sum += source_value
		new_cache[stat_name] = (_base[stat_name] + flat_sum) * (1.0 + percent_sum)
		var old_value: float = float(_cache.get(stat_name, 0.0))
		if _cache.has(stat_name) and not is_equal_approx(old_value, new_cache[stat_name]):
			stat_changed.emit(stat_name, old_value, new_cache[stat_name])
	_cache = new_cache
	_dirty = false